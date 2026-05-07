import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Generate unique 8-character room code
function generateRoomCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, roomId, roomCode, playerName, category, maxPlayers } = body;

    if (action === "CREATE") {
      // Generate unique room code
      let code = generateRoomCode();
      let attempts = 0;
      const maxAttempts = 10;
      
      // Ensure code is unique
      while (attempts < maxAttempts) {
        const existing = await prisma.gameRoom.findUnique({
          where: { code }
        });
        if (!existing) break;
        code = generateRoomCode();
        attempts++;
      }

      // Create a temporary creator ID (will be replaced after player creation)
      const tempCreatorId = "TEMP_" + Math.random().toString(36).substring(7);

      // Create a new game room
      const room = await prisma.gameRoom.create({
        data: {
          code: code,
          name: `Room ${code}`,
          category: category || "All",
          maxPlayers: maxPlayers || 4,
          gameStatus: "LOBBY",
          creatorId: tempCreatorId,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Expires in 24 hours
        },
      });

      // Create the creator as the first player
      const creator = await prisma.player.create({
        data: {
          name: playerName || "Player",
          roomId: room.id,
          score: 0,
          answered: false,
          isReady: true,
        },
      });

      // Update room with actual creator ID
      const updatedRoom = await prisma.gameRoom.update({
        where: { id: room.id },
        data: { creatorId: creator.id },
      });

      return NextResponse.json({ 
        success: true, 
        roomId: updatedRoom.id, 
        roomCode: updatedRoom.code,
        playerId: creator.id,
        isCreator: true 
      });
    }

    if (action === "JOIN") {
      // Join an existing room by code
      const room = await prisma.gameRoom.findUnique({
        where: { code: roomCode },
        include: { players: true },
      });

      if (!room) {
        return NextResponse.json(
          { success: false, error: "Room not found" },
          { status: 404 }
        );
      }

      if (room.players.length >= room.maxPlayers) {
        return NextResponse.json(
          { success: false, error: "Room is full" },
          { status: 400 }
        );
      }

      if (room.gameStatus !== "LOBBY") {
        return NextResponse.json(
          { success: false, error: "Game has already started" },
          { status: 400 }
        );
      }

      // Check if room has expired
      if (new Date() > room.expiresAt) {
        return NextResponse.json(
          { success: false, error: "Room has expired" },
          { status: 400 }
        );
      }

      // Add player to room
      const player = await prisma.player.create({
        data: {
          name: playerName || "Player",
          roomId: room.id,
          score: 0,
          answered: false,
          isReady: true,
        },
      });

      return NextResponse.json({ 
        success: true, 
        playerId: player.id, 
        roomId: room.id,
        roomCode: room.code,
        category: room.category,
        creatorId: room.creatorId,
        isCreator: room.creatorId === player.id 
      });
    }

    if (action === "GET_ROOM") {
      // Get room info with players
      const room = await prisma.gameRoom.findUnique({
        where: { id: roomId },
        include: {
          players: {
            select: {
              id: true,
              name: true,
              score: true,
              answered: true,
              correctAnswer: true,
            },
          },
        },
      });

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
          players: room.players,
          maxPlayers: room.maxPlayers,
          currentCardIndex: room.currentCardIndex,
          gameStatus: room.gameStatus,
          createdAt: room.createdAt,
        },
      });
    }

    if (action === "UPDATE_SCORE") {
      // Update a player's score
      const player = await prisma.player.update({
        where: { id: body.playerId },
        data: {
          score: body.score,
          answered: body.answered || false,
        },
      });

      return NextResponse.json({ success: true, player });
    }

    if (action === "UPDATE_ROOM_STATUS") {
      // Update room status (for starting/ending games)
      const room = await prisma.gameRoom.update({
        where: { id: roomId },
        data: {
          gameStatus: body.gameStatus,
          currentCardIndex: body.currentCardIndex || 0,
        },
      });

      return NextResponse.json({ success: true, room });
    }

    if (action === "START_GAME") {
      // Start the game (only creator can do this)
      const room = await prisma.gameRoom.findUnique({
        where: { id: roomId },
        include: { players: true },
      });

      if (!room) {
        return NextResponse.json(
          { success: false, error: "Room not found" },
          { status: 404 }
        );
      }

      if (room.creatorId !== body.playerId) {
        return NextResponse.json(
          { success: false, error: "Only room creator can start the game" },
          { status: 403 }
        );
      }

      if (room.players.length < 1) {
        return NextResponse.json(
          { success: false, error: "No players in room" },
          { status: 400 }
        );
      }

      const updatedRoom = await prisma.gameRoom.update({
        where: { id: roomId },
        data: {
          gameStatus: "IN_PROGRESS",
          currentCardIndex: 0,
        },
        include: { players: true },
      });

      return NextResponse.json({ 
        success: true, 
        room: {
          id: updatedRoom.id,
          gameStatus: updatedRoom.gameStatus,
          players: updatedRoom.players,
          category: updatedRoom.category,
          currentCardIndex: updatedRoom.currentCardIndex,
        }
      });
    }

    if (action === "DELETE_ROOM") {
      // Delete a room (cleans up expired rooms)
      await prisma.gameRoom.delete({
        where: { id: roomId },
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Room management error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
