"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  Play,
  ChevronLeft,
  Loader,
  Zap,
  Copy,
} from "lucide-react";

interface MultiplayerLobbyProps {
  onStartGame: (roomId: string, playerId: string, playerName: string, category: string, isCreator: boolean, roomCode: string) => void;
  onBack: () => void;
}

const CATEGORIES = [
  { name: "React", emoji: "⚛️" },
  { name: "Next.js", emoji: "▲" },
  { name: "TypeScript", emoji: "📘" },
  { name: "Database", emoji: "🗄️" },
  { name: "All", emoji: "🎓" },
];

export default function MultiplayerLobby({
  onStartGame,
  onBack,
}: MultiplayerLobbyProps) {
  const [mode, setMode] = useState<"menu" | "create" | "join">("menu");
  const [playerName, setPlayerName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [createdRoomData, setCreatedRoomData] = useState<{ roomId: string; roomCode: string; playerId: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreateRoom = async () => {
    if (!playerName.trim()) {
      setError("Please enter your name");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE",
          category: selectedCategory,
          maxPlayers: 4,
        }),
      });

      const data = await response.json();
      if (data.success) {
        // Store room data and show the "Room Created" screen
        setCreatedRoomData(data);
        setMode("create");
      } else {
        setError(data.error || "Failed to create room");
      }
    } catch (err) {
      setError("Error creating room");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim()) {
      setError("Please enter your name");
      return;
    }

    if (!roomId.trim()) {
      setError("Please enter a room code");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "JOIN",
          roomCode: roomId, // Send room code instead of roomId
          playerName,
        }),
      });

      const data = await response.json();
      if (data.success) {
        // Pass roomCode to the caller
        onStartGame(data.roomId, data.playerId, playerName, data.category, data.isCreator, data.roomCode);
      } else {
        setError(data.error || "Failed to join room");
      }
    } catch (err) {
      setError("Error joining room");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const copyRoomId = async () => {
    if (createdRoomData?.roomCode) {
      await navigator.clipboard.writeText(createdRoomData.roomCode.toUpperCase());
      // Optional: Show a toast or temporary success message
    }
  };

  const startGame = () => {
    if (createdRoomData) {
      onStartGame(
        createdRoomData.roomId,
        createdRoomData.playerId,
        playerName,
        selectedCategory,
        true,
        createdRoomData.roomCode
      );
    }
  };

  // Room Created Screen
  if (mode === "create" && createdRoomData) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="glassmorphism p-8 rounded-2xl text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2 }}
              className="mb-6"
            >
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="text-3xl font-bold mb-2">Room Created!</h2>
              <p className="text-gray-400">Share this code with your friends</p>
            </motion.div>

            <div className="bg-white/[0.05] border-2 border-purple-400/50 rounded-lg p-6 mb-6">
              <p className="text-sm text-gray-400 mb-3">Room Code</p>
              <p className="text-4xl font-bold font-mono text-purple-300 mb-4">
                {createdRoomData.roomCode.toUpperCase()}
              </p>
              <motion.button
                onClick={copyRoomId}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="w-full py-2 bg-purple-500/20 hover:bg-purple-500/30 rounded-lg text-purple-300 font-medium flex items-center justify-center gap-2 transition-all"
              >
                <Copy className="w-4 h-4" />
                Copy Code
              </motion.button>
            </div>

            <div className="space-y-3 mb-6">
              <p className="text-sm text-gray-400">
                Waiting for other players to join...
              </p>
              <div className="flex justify-center gap-2">
                <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" />
                <div
                  className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.1s" }}
                />
                <div
                  className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.2s" }}
                />
              </div>
            </div>

            <motion.button
              onClick={startGame}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 rounded-lg font-bold flex items-center justify-center gap-2 transition-all mb-3"
            >
              <Play className="w-5 h-5" />
              Enter Lobby
            </motion.button>

            <motion.button
              onClick={() => {
                setMode("menu");
                setCreatedRoomData(null);
                setError("");
              }}
              className="w-full py-2 text-gray-400 hover:text-white hover:bg-white/[0.05] rounded-lg transition-all"
            >
              Cancel
            </motion.button>
          </div>
        </motion.div>
      </main>
    );
  }

  // Main Menu
  if (mode === "menu") {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-2xl"
        >
          <div className="text-center mb-12">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2 }}
              className="flex items-center justify-center gap-3 mb-4"
            >
              <Users className="w-10 h-10 text-purple-400" />
              <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                Multiplayer Mode
              </h1>
            </motion.div>
            <p className="text-gray-400 text-lg">
              Challenge friends to quiz battles
            </p>
          </div>

          <div className="space-y-4 mb-8">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setMode("create");
                setError("");
              }}
              className="w-full p-6 glassmorphism hover:bg-white/[0.08] rounded-2xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white mb-2">
                    Create Room
                  </h3>
                  <p className="text-sm text-gray-400">
                    Start a new game and invite friends
                  </p>
                </div>
                <Zap className="w-6 h-6 text-yellow-400 group-hover:translate-y-1 transition-transform" />
              </div>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setMode("join");
                setError("");
              }}
              className="w-full p-6 glassmorphism hover:bg-white/[0.08] rounded-2xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white mb-2">
                    Join Room
                  </h3>
                  <p className="text-sm text-gray-400">
                    Enter a room code to join a game
                  </p>
                </div>
                <Users className="w-6 h-6 text-blue-400 group-hover:translate-y-1 transition-transform" />
              </div>
            </motion.button>
          </div>

          <motion.button
            onClick={onBack}
            className="w-full py-3 text-gray-400 hover:text-white hover:bg-white/[0.05] rounded-lg transition-all flex items-center justify-center gap-2"
          >
            <ChevronLeft className="w-5 h-5" />
            Back to Single Player
          </motion.button>
        </motion.div>
      </main>
    );
  }

  // Create Room
  if (mode === "create" && !createdRoomData) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <button
            onClick={() => {
              setMode("menu");
              setError("");
            }}
            className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            Back
          </button>

          <div className="glassmorphism p-8 rounded-2xl">
            <h2 className="text-2xl font-bold mb-6">Create Room</h2>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-3">
                  Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.name}
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`p-3 rounded-lg border-2 transition-all text-sm font-medium ${
                        selectedCategory === cat.name
                          ? "bg-purple-500/20 border-purple-400 text-purple-300"
                          : "bg-white/[0.05] border-white/10 text-gray-300 hover:border-white/20"
                      }`}
                    >
                      <span className="mr-2">{cat.emoji}</span>
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-400 mb-4 p-3 bg-red-500/10 rounded-lg">
                {error}
              </p>
            )}

            <motion.button
              onClick={handleCreateRoom}
              disabled={loading}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:opacity-50 rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  Create Room
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      </main>
    );
  }

  // Join Room
  if (mode === "join") {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <button
            onClick={() => {
              setMode("menu");
              setError("");
            }}
            className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            Back
          </button>

          <div className="glassmorphism p-8 rounded-2xl">
            <h2 className="text-2xl font-bold mb-6">Join Room</h2>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-2">
                  Room Code
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  placeholder="e.g., ABC12345"
                  maxLength={8}
                  className="w-full px-4 py-2 bg-white/[0.05] border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-center"
                />
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-400 mb-4 p-3 bg-red-500/10 rounded-lg">
                {error}
              </p>
            )}

            <motion.button
              onClick={handleJoinRoom}
              disabled={loading}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:opacity-50 rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  Joining...
                </>
              ) : (
                <>
                  <Users className="w-5 h-5" />
                  Join Room
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      </main>
    );
  }

  return null;
}
