"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, Play, Loader, LogOut } from "lucide-react";
import { Socket } from "socket.io-client";

interface Player {
  id: string;
  name: string;
  score: number;
  answered: boolean;
}

interface GameLobbyProps {
  roomId: string;
  playerId: string;
  playerName: string;
  isCreator: boolean;
  category: string;
  roomCode: string;
  socket: Socket | null;
  onStartGame: () => void;
  onLeave: () => void;
}

export default function GameLobby({
  roomId,
  playerId,
  playerName,
  isCreator,
  category,
  roomCode,
  socket,
  onStartGame,
  onLeave,
}: GameLobbyProps) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch initial room data and setup Socket.IO listeners
  useEffect(() => {
    const fetchRoomData = async () => {
      try {
        // Fetch room data to get initial player list
        const response = await fetch("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "GET_ROOM",
            roomId,
          }),
        });

        const data = await response.json();
        if (data.success && data.room?.players) {
          setPlayers(data.room.players);
        }
      } catch (error) {
        console.error("Failed to fetch room data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRoomData();
  }, [roomId]);

  // Emit join_room to notify socket server and trigger broadcast
  useEffect(() => {
    if (!socket || !socket.connected) return;

    console.log(`[LOBBY] Emitting join_room for ${playerName} in room ${roomId}`);
    socket.emit("join_room", {
      roomId,
      playerName,
      playerId,
      isCreator,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, roomId, playerId, isCreator, playerName]);

  // Listen for player joined/left events
  useEffect(() => {
    if (!socket) return;

    const handlePlayerJoined = (data: { players: Player[] }) => {
      console.log("Player joined - updating list:", data.players);
      setPlayers(data.players || []);
    };

    const handlePlayerLeft = (data: { players: Player[] }) => {
      console.log("Player left - updating list:", data.players);
      setPlayers(data.players || []);
    };

    socket.on("player_joined", handlePlayerJoined);
    socket.on("player_left", handlePlayerLeft);

    return () => {
      socket.off("player_joined", handlePlayerJoined);
      socket.off("player_left", handlePlayerLeft);
    };
  }, [socket]);

  const handleStartGame = async () => {
    setLoading(true);
    try {
      console.log("🎮 Creator is starting the game...", { roomId, playerId });
      
      // Call API to start game
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "START_GAME",
          roomId,
          playerId,
        }),
      });

      const data = await response.json();
      console.log("📡 START_GAME API response:", data);
      
      if (data.success) {
        // Emit start_game event via Socket.IO
        console.log("📤 Emitting start_game socket event...", { roomId, playerId });
        socket?.emit("start_game", {
          roomId,
          playerId,
        });
        
        console.log("✅ Creator transitioning to game screen");
        onStartGame();
      } else {
        console.error("❌ Failed to start game:", data.error);
      }
    } catch (error) {
      console.error("❌ Error starting game:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        {/* Header */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2 }}
            className="flex items-center justify-center gap-2 mb-4"
          >
            <Users className="w-8 h-8 text-purple-400" />
            <h1 className="text-4xl font-bold">Game Lobby</h1>
          </motion.div>
          <p className="text-gray-400 text-lg">
            Category: <span className="text-purple-300 font-semibold">{category}</span>
          </p>
          <p className="text-gray-400 text-sm mt-2">
            Room Code: <span className="text-blue-300 font-mono font-semibold">{roomCode.toUpperCase()}</span>
          </p>
          {isCreator && (
            <p className="text-yellow-400 text-sm mt-2 flex items-center justify-center gap-1">
              ⭐ You are the room creator
            </p>
          )}
        </div>

        {/* Players List */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="glassmorphism p-8 rounded-2xl mb-8"
        >
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-400" />
            Players ({players.length})
          </h2>

          <div className="space-y-3">
            {players.map((player, index) => (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`p-4 rounded-lg flex items-center justify-between transition-all ${
                  player.id === playerId
                    ? "bg-purple-500/20 border-2 border-purple-500/50"
                    : "bg-white/[0.05] border border-white/10"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center font-bold text-white">
                    {index + 1}
                  </div>
                  <div>
                    <p className="font-bold text-white">{player.name}</p>
                    {player.id === playerId && (
                      <p className="text-xs text-purple-300">You</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="w-2 h-2 bg-green-400 rounded-full"
                  />
                  <span className="text-xs text-green-400">Ready</span>
                </div>
              </motion.div>
            ))}
          </div>

          {players.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8"
            >
              <Loader className="w-8 h-8 text-gray-400 mx-auto mb-2 animate-spin" />
              <p className="text-gray-400">Waiting for players...</p>
            </motion.div>
          )}
        </motion.div>

        {/* Room Code Display */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="glassmorphism p-6 rounded-xl mb-8 text-center"
        >
          <p className="text-gray-400 text-sm mb-2">Share this code with friends:</p>
          <motion.p
            className="text-3xl font-bold text-purple-300 font-mono tracking-widest"
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
          >
            {roomId?.substring(0, 8).toUpperCase()}
          </motion.p>
        </motion.div>

        {/* Action Buttons */}
        <div className="space-y-4">
          {isCreator && (
            <motion.button
              onClick={handleStartGame}
              disabled={loading || players.length === 0}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  Starting Game...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Start Game ({players.length} player{players.length !== 1 ? "s" : ""})
                </>
              )}
            </motion.button>
          )}

          {!isCreator && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="glassmorphism p-4 rounded-lg text-center"
            >
              <p className="text-gray-400">Waiting for room creator to start...</p>
              <motion.div
                animate={{ opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="flex gap-1 justify-center mt-3"
              >
                <div className="w-2 h-2 bg-purple-400 rounded-full" />
                <div className="w-2 h-2 bg-purple-400 rounded-full" />
                <div className="w-2 h-2 bg-purple-400 rounded-full" />
              </motion.div>
            </motion.div>
          )}

          <motion.button
            onClick={onLeave}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-full py-3 glassmorphism hover:bg-white/[0.08] rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
          >
            <LogOut className="w-5 h-5" />
            Leave Lobby
          </motion.button>
        </div>
      </motion.div>
    </main>
  );
}
