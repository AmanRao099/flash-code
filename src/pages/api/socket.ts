import { Server as HTTPServer } from "http";
import { NextApiRequest, NextApiResponse } from "next";
import { Server as IOServer } from "socket.io";

// Map to store active rooms and their players
interface RoomData {
  players: Record<string, { id: string; name: string; score: number; answered: boolean }>;
  creatorId: string | null;
  startedAt: Date | null;
}

const activeRooms = new Map<string, RoomData>();

const ioHandler = (req: NextApiRequest, res: NextApiResponse): void => {
  // If Socket.IO server is already initialized, just return
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((res.socket as any).server?.io) {
    res.end();
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const httpServer = (res.socket as any).server as HTTPServer;
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const io = new IOServer(httpServer as any, {
      path: "/api/socket",
      addTrailingSlash: false,
      cors: {
        origin: ["http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "http://localhost:3003"],
        credentials: true,
        methods: ["GET", "POST"],
      },
      transports: ["websocket", "polling"],
    });

    // Store rooms data
    io.use((socket, next) => {
      console.log("Socket middleware:", socket.id);
      next();
    });

    io.on("connection", (socket) => {
      console.log(`[SOCKET SERVER] ✅ Player connected: ${socket.id}`);


      // Join room event
      socket.on("join_room", (data: { roomId: string; playerName: string; playerId: string; isCreator: boolean }): void => {
        const { roomId, playerName, playerId, isCreator } = data;
        socket.join(roomId);

        console.log(`[SOCKET SERVER] 👤 Player ${playerName} (${playerId}) joining room ${roomId} (creator: ${isCreator})`);

        if (!activeRooms.has(roomId)) {
          activeRooms.set(roomId, {
            players: {},
            creatorId: isCreator ? playerId : null,
            startedAt: null,
          });
          console.log(`[SOCKET SERVER] ✨ Created new room ${roomId}`);
        }

        const room = activeRooms.get(roomId)!;
        room.players[playerId] = {
          id: playerId,
          name: playerName,
          score: 0,
          answered: false,
        };
        
        if (isCreator) {
          room.creatorId = playerId;
        }

        console.log(`[SOCKET SERVER] 📢 Broadcasting player_joined to room ${roomId} with ${Object.keys(room.players).length} players`);
        // Broadcast to all players in room
        io.to(roomId).emit("player_joined", {
          players: Object.values(room.players),
          totalPlayers: Object.keys(room.players).length,
          creatorId: room.creatorId,
        });
      });

      // Start game event (only creator)
      socket.on("start_game", (data: { roomId: string; playerId: string }): void => {
        const { roomId, playerId } = data;
        const room = activeRooms.get(roomId);

        console.log(`[SOCKET SERVER] 📥 Received start_game event from ${playerId} for room ${roomId}`);

        if (!room || room.creatorId !== playerId) {
          console.log(`[SOCKET SERVER] ❌ Unauthorized start_game attempt. Room exists: ${!!room}, Creator check: ${room?.creatorId === playerId}`);
          socket.emit("error", { message: "Only creator can start game" });
          return;
        }

        room.startedAt = new Date();

        console.log(`[SOCKET SERVER] 🎮 Broadcasting game_started to room ${roomId} (${Object.keys(room.players).length} players)`);
        io.to(roomId).emit("game_started", {
          players: Object.values(room.players),
          creatorId: room.creatorId,
        });
      });

      // Card flipped event (player answered)
      socket.on(
        "card_flipped",
        (data: { roomId: string; playerId: string; score: number }): void => {
          const { roomId, playerId, score } = data;
          const room = activeRooms.get(roomId);

          if (room && room.players[playerId]) {
            room.players[playerId].score = score;
            room.players[playerId].answered = true;

            io.to(roomId).emit("score_updated", {
              players: Object.values(room.players),
            });
          }
        }
      );

      // Answer selected event (handles correct/incorrect)
      socket.on(
        "answer_selected",
        (data: { roomId: string; playerId: string; isCorrect: boolean; newScore: number }): void => {
          const { roomId, playerId, newScore } = data;
          const room = activeRooms.get(roomId);

          if (room && room.players[playerId]) {
            // Update score (will be incremented if correct, same if wrong)
            room.players[playerId].score = newScore;
            room.players[playerId].answered = true;

            io.to(roomId).emit("score_updated", {
              players: Object.values(room.players),
            });
          }
        }
      );

      // Next card event - not needed anymore since each player navigates independently
      // Keeping for backward compatibility but not used
      socket.on("next_card", (): void => {
        // Each player navigates independently, no need to sync
      });

      // Game finished event - when a player completes all cards
      socket.on("game_finished", (data: { roomId: string; playerId: string; finalScore: number }): void => {
        const { roomId, playerId, finalScore } = data;
        const room = activeRooms.get(roomId);

        if (room && room.players[playerId]) {
          // Mark player as finished
          room.players[playerId].score = finalScore;

          // Broadcast updated scores to all players in room
          io.to(roomId).emit("score_updated", {
            players: Object.values(room.players),
          });

          // Broadcast game completion to all players
          io.to(roomId).emit("game_completed", {
            finalScores: Object.values(room.players),
          });
        }
      });

      // Leave room
      socket.on("leave_room", (data: { roomId: string }): void => {
        const { roomId } = data;
        socket.leave(roomId);

        const room = activeRooms.get(roomId);
        if (room) {
          // Find and remove the player
          for (const [playerId] of Object.entries(room.players)) {
            delete room.players[playerId];
            break;
          }

          if (Object.keys(room.players).length === 0) {
            activeRooms.delete(roomId);
          } else {
            io.to(roomId).emit("player_left", {
              players: Object.values(room.players),
              totalPlayers: Object.keys(room.players).length,
            });
          }
        }
      });

      socket.on("disconnect", () => {
        console.log(`Player disconnected: ${socket.id}`);
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (res.socket as any).server.io = io;
  } catch (error) {
    console.error("Socket.IO initialization error:", error);
  }

  res.end();
};

export default ioHandler;
