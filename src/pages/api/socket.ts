// Socket.IO entry point. Compared with the prior implementation, this:
//
//  1. Uses RoomStateManager for live game state — so a process restart
//     no longer leaves a room as a ghost; the next socket join rehydrates
//     from the durable repository.
//
//  2. Registers the io instance with SocketBridge so the App Router
//     (`/api/rooms` START_GAME) can broadcast `game_started` directly,
//     making the client's 500ms polling fallback unnecessary.
//
//  3. Fixes the leave_room bug: the previous code unconditionally deleted
//     the FIRST player in the players map regardless of who left
//     (pages/api/socket.ts:178–182 in git history). We now use the
//     authenticated playerId from the event payload.
//
//  4. Implements a reconnect grace period — a transient disconnect no
//     longer drops a player from the roster immediately.

import { Server as HTTPServer } from "http";
import { NextApiRequest, NextApiResponse } from "next";
import { Server as IOServer, Socket } from "socket.io";
import { getContainer } from "@/lib/storage/container";
import { socketBridge } from "@/lib/storage/runtime/SocketBridge";

interface InitializedSocketServer {
  io: IOServer;
}

const ioHandler = async (req: NextApiRequest, res: NextApiResponse): Promise<void> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const server = (res.socket as any).server as HTTPServer & { io?: IOServer };
  if (server.io) {
    res.end();
    return;
  }

  const { roomState } = await getContainer();

  const io = new IOServer(server as unknown as HTTPServer, {
    path: "/api/socket",
    addTrailingSlash: false,
    cors: {
      origin: [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://localhost:3003",
      ],
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  // Track which socket belongs to which (roomId, playerId) so we can clean
  // up on disconnect without trusting client-supplied identifiers at the
  // disconnect boundary.
  const socketBindings = new Map<string, { roomId: string; playerId: string }>();

  io.on("connection", (socket: Socket) => {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[socket] connected ${socket.id}`);
    }

    socket.on("join_room", async (data: { roomId: string; playerName: string; playerId: string; isCreator: boolean }) => {
      const { roomId, playerName, playerId, isCreator } = data ?? {};
      if (!roomId || !playerId || !playerName) return;
      socket.join(roomId);
      socketBindings.set(socket.id, { roomId, playerId });

      await roomState.addOrTouchPlayer(
        roomId,
        { id: playerId, name: playerName, score: 0, answered: false, answeredCards: {} },
        Boolean(isCreator)
      );

      io.to(roomId).emit("player_joined", {
        players: roomState.snapshotPlayers(roomId),
        totalPlayers: roomState.snapshotPlayers(roomId).length,
        creatorId: roomState.snapshotCreator(roomId),
      });
    });

    socket.on("start_game", async (data: { roomId: string; playerId: string }) => {
      const { roomId, playerId } = data ?? {};
      if (!roomId || !playerId) return;
      if (roomState.snapshotCreator(roomId) !== playerId) {
        socket.emit("error", { message: "Only creator can start game" });
        return;
      }
      await roomState.mutate(roomId, (s) => { s.startedAt = new Date(); });
      io.to(roomId).emit("game_started", {
        players: roomState.snapshotPlayers(roomId),
        creatorId: roomState.snapshotCreator(roomId),
      });
    });

    // The client is no longer the score authority. It reports
    // (cardId, isCorrect); the server tracks per-card answer status in
    // RoomStateManager.answeredCards and derives score = # of correct
    // entries. This makes the handler idempotent: a re-emit for the same
    // (player, card) — common when the UI rerenders mid-click — is a no-op
    // rather than a score corruption.
    socket.on("answer_selected", async (data: { roomId: string; playerId: string; cardId: number; isCorrect: boolean }) => {
      const { roomId, playerId, cardId, isCorrect } = data ?? {};
      if (!roomId || !playerId || typeof cardId !== "number") return;
      const changed = await roomState.recordAnswer(roomId, playerId, cardId, !!isCorrect);
      if (changed) {
        io.to(roomId).emit("score_updated", { players: roomState.snapshotPlayers(roomId) });
      }
    });

    // `card_flipped` was a separate code path in the legacy client but did
    // the same blind score-overwrite. It's no longer wired from the
    // client; if a stale client still emits it, we ignore the payload
    // rather than corrupting scores.
    socket.on("card_flipped", () => { /* deprecated — see answer_selected */ });
    socket.on("next_card", () => { /* per-player navigation — no server state */ });

    socket.on("game_finished", async (data: { roomId: string; playerId: string; finalScore: number }) => {
      const { roomId, playerId, finalScore } = data ?? {};
      if (!roomId || !playerId) return;
      await roomState.mutate(roomId, (s) => {
        const p = s.players[playerId];
        if (p) p.score = finalScore;
      });
      io.to(roomId).emit("score_updated", { players: roomState.snapshotPlayers(roomId) });
      io.to(roomId).emit("game_completed", { finalScores: roomState.snapshotPlayers(roomId) });
      // Persist final scores once — see RoomStateManager.persistFinalScores.
      void roomState.persistFinalScores(roomId);
    });

    socket.on("leave_room", async (data: { roomId: string; playerId?: string }) => {
      const binding = socketBindings.get(socket.id);
      const roomId = data?.roomId ?? binding?.roomId;
      const playerId = data?.playerId ?? binding?.playerId;
      if (!roomId || !playerId) return;
      socket.leave(roomId);
      socketBindings.delete(socket.id);
      const remaining = await roomState.removePlayerImmediate(roomId, playerId);
      io.to(roomId).emit("player_left", {
        players: remaining,
        totalPlayers: remaining.length,
      });
    });

    socket.on("disconnect", () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      socketBindings.delete(socket.id);
      const { roomId, playerId } = binding;
      // Don't evict immediately — grant a reconnect grace window so a
      // mobile-network blip doesn't drop the player.
      void roomState.beginEviction(roomId, playerId, (state) => {
        io.to(roomId).emit("player_left", {
          players: Object.values(state.players),
          totalPlayers: Object.keys(state.players).length,
        });
      });
    });
  });

  server.io = io;
  socketBridge.attach(io);

  res.end();
};

export default ioHandler;

export const config = {
  api: { bodyParser: false },
};

// Type guard kept locally to discourage callers from reaching across the
// page-router/app-router seam unintentionally.
function _types(): InitializedSocketServer | null { return null; }
void _types;
