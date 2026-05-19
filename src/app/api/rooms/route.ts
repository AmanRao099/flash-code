// Rooms API. The on-the-wire request/response contract is preserved
// EXACTLY — every action verb returns the same JSON shape as the prior
// Prisma version, so the React components keep working unmodified.
//
// Architectural changes vs. the previous implementation:
//   - createWithCreator is now ONE atomic transaction (was 3 separate writes
//     with a TEMP_ placeholder creatorId — root cause of intermittent
//     corruption after a crash mid-CREATE).
//   - START_GAME emits the `game_started` socket event server-side via
//     SocketBridge, which lets the client drop its 500ms polling fallback.
//   - Validation is enforced at the boundary; malformed input returns 400
//     instead of crashing the route.

import { NextResponse } from "next/server";
import { getContainer } from "@/lib/storage/container";
import { socketBridge } from "@/lib/storage/runtime/SocketBridge";
import { NotFoundError, UniqueConstraintError } from "@/lib/storage/engine";

export const dynamic = "force-dynamic";

// 8-character A-Z 0-9 codes. Note: replace with crypto.randomBytes in the
// future; Math.random is acceptable here because uniqueness is enforced by
// the unique index and the engine retries on collision.
function generateRoomCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

function badRequest(message: string) {
  return NextResponse.json({ success: false, error: message }, { status: 400 });
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body as { action?: string };
    if (!isNonEmptyString(action)) return badRequest("Missing action");

    const { gameRooms, players, roomState } = await getContainer();

    if (action === "CREATE") {
      const { playerName, category, maxPlayers } = body as {
        playerName?: string;
        category?: string;
        maxPlayers?: number;
      };
      const result = await gameRooms.createWithCreator({
        creatorName: isNonEmptyString(playerName) ? playerName.trim().slice(0, 32) : "Player",
        category: isNonEmptyString(category) ? category : "All",
        maxPlayers: Number.isFinite(maxPlayers) && (maxPlayers as number) > 0
          ? Math.min(Math.max(Math.floor(maxPlayers as number), 1), 16)
          : 4,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        generateCode: generateRoomCode,
      });
      return NextResponse.json({
        success: true,
        roomId: result.room.id,
        roomCode: result.room.code,
        playerId: result.creator.id,
        isCreator: true,
      });
    }

    if (action === "JOIN") {
      const { roomCode, playerName } = body as { roomCode?: string; playerName?: string };
      if (!isNonEmptyString(roomCode)) return badRequest("Missing room code");
      const name = isNonEmptyString(playerName) ? playerName.trim().slice(0, 32) : "Player";

      const room = await gameRooms.findByCodeWithPlayers(roomCode);
      if (!room) {
        return NextResponse.json(
          { success: false, error: "Room not found" },
          { status: 404 }
        );
      }
      if (room.players.length >= room.maxPlayers) {
        return badRequest("Room is full");
      }
      if (room.gameStatus !== "LOBBY") {
        return badRequest("Game has already started");
      }
      if (new Date(room.expiresAt) < new Date()) {
        return badRequest("Room has expired");
      }

      let player;
      try {
        player = await players.create({ roomId: room.id, name });
      } catch (err) {
        if (err instanceof UniqueConstraintError) {
          return NextResponse.json(
            { success: false, error: "Name already taken in this room" },
            { status: 409 }
          );
        }
        throw err;
      }

      return NextResponse.json({
        success: true,
        playerId: player.id,
        roomId: room.id,
        roomCode: room.code,
        category: room.category,
        creatorId: room.creatorId,
        isCreator: room.creatorId === player.id,
      });
    }

    if (action === "GET_ROOM") {
      const { roomId } = body as { roomId?: string };
      if (!isNonEmptyString(roomId)) return badRequest("Missing roomId");
      const room = await gameRooms.findByIdWithPlayers(roomId);
      if (!room) {
        return NextResponse.json(
          { success: false, error: "Room not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        room: {
          id: room.id,
          name: room.name,
          category: room.category,
          players: room.players.map(p => ({
            id: p.id,
            name: p.name,
            score: p.score,
            answered: p.answered,
            correctAnswer: p.correctAnswer,
          })),
          maxPlayers: room.maxPlayers,
          currentCardIndex: room.currentCardIndex,
          gameStatus: room.gameStatus,
          createdAt: room.createdAt,
        },
      });
    }

    if (action === "UPDATE_SCORE") {
      const { playerId, score, answered } = body as {
        playerId?: string;
        score?: number;
        answered?: boolean;
      };
      if (!isNonEmptyString(playerId)) return badRequest("Missing playerId");
      const player = await players.updateScore(
        playerId,
        Number.isFinite(score) ? Math.max(0, Math.floor(score as number)) : 0,
        !!answered
      );
      return NextResponse.json({ success: true, player });
    }

    if (action === "UPDATE_ROOM_STATUS") {
      const { roomId, gameStatus, currentCardIndex } = body as {
        roomId?: string;
        gameStatus?: "LOBBY" | "IN_PROGRESS" | "FINISHED";
        currentCardIndex?: number;
      };
      if (!isNonEmptyString(roomId)) return badRequest("Missing roomId");
      if (gameStatus !== "LOBBY" && gameStatus !== "IN_PROGRESS" && gameStatus !== "FINISHED") {
        return badRequest("Invalid gameStatus");
      }
      const room = await gameRooms.updateStatus(
        roomId,
        gameStatus,
        Number.isFinite(currentCardIndex) ? (currentCardIndex as number) : undefined
      );
      return NextResponse.json({ success: true, room });
    }

    if (action === "START_GAME") {
      const { roomId, playerId } = body as { roomId?: string; playerId?: string };
      if (!isNonEmptyString(roomId)) return badRequest("Missing roomId");
      if (!isNonEmptyString(playerId)) return badRequest("Missing playerId");

      let room;
      try {
        room = await gameRooms.startGame(roomId, playerId);
      } catch (err) {
        if (err instanceof NotFoundError) {
          return NextResponse.json(
            { success: false, error: "Room not found" },
            { status: 404 }
          );
        }
        if (err instanceof Error && err.message.startsWith("Only room creator")) {
          return NextResponse.json({ success: false, error: err.message }, { status: 403 });
        }
        throw err;
      }

      // Materialize active room state and broadcast — this is what allows
      // the client to drop its 500ms polling fallback. The broadcast is
      // best-effort; if the socket server hasn't initialized yet,
      // SocketBridge buffers a small queue until it does.
      await roomState.seedFromPersistent(roomId, room.players);
      socketBridge.emitToRoom(roomId, "game_started", {
        players: roomState.snapshotPlayers(roomId),
        creatorId: roomState.snapshotCreator(roomId),
      });

      return NextResponse.json({
        success: true,
        room: {
          id: room.id,
          gameStatus: room.gameStatus,
          players: room.players,
          category: room.category,
          currentCardIndex: room.currentCardIndex,
        },
      });
    }

    if (action === "DELETE_ROOM") {
      const { roomId } = body as { roomId?: string };
      if (!isNonEmptyString(roomId)) return badRequest("Missing roomId");
      await gameRooms.delete(roomId);
      return NextResponse.json({ success: true });
    }

    return badRequest("Invalid action");
  } catch (error) {
    console.error("Room management error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
