"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Users, Trophy, RotateCcw, LogOut } from "lucide-react";
import { io, Socket } from "socket.io-client";
import FlashCard from "@/components/FlashCard";
import ProgressBar from "@/components/ProgressBar";
import GameLobby from "@/components/GameLobby";
import { generateQuizOptions } from "@/lib/quizOptions";

interface Player {
  id: string;
  name: string;
  score: number;
  answered: boolean;
}

interface FlashCardData {
  id: number;
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

interface MultiplayerGameProps {
  roomId: string;
  playerName: string;
  playerId: string;
  category: string;
  isCreator?: boolean;
  roomCode: string;
  onLeave: () => void;
}

export default function MultiplayerGame({
  roomId,
  playerName,
  playerId,
  category,
  isCreator = false,
  roomCode,
  onLeave,
}: MultiplayerGameProps) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [cards, setCards] = useState<FlashCardData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [gameFinished, setGameFinished] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [inLobby, setInLobby] = useState(true);

  // Selections keyed by card id. This survives parent re-renders triggered
  // by socket broadcasts and serves as the single source of truth for the
  // per-card "have I answered yet?" idempotency check.
  const [answersByCard, setAnswersByCard] = useState<Record<number, string>>({});

  // Memoized options for the current card. Must live above all early-return
  // branches so React's hook order is stable across renders. Order is
  // derived deterministically from card.id so every player sees the same
  // option order — fixes the cross-client option-mismatch bug.
  const currentCardForOptions = cards[currentIndex];
  const currentOptions = useMemo(() => {
    if (!currentCardForOptions) return [] as string[];
    return generateQuizOptions(currentCardForOptions, cards);
  }, [currentCardForOptions, cards]);

  const currentSelection = currentCardForOptions
    ? answersByCard[currentCardForOptions.id] ?? null
    : null;
  const answerSelected = currentSelection !== null;

  // Fetch cards and setup socket
  useEffect(() => {
    const fetchCards = async () => {
      try {
        const url = category && category !== "All"
          ? `/api/cards?category=${category}`
          : "/api/cards";
        const response = await fetch(url);
        const data = await response.json();
        setCards(data);
        setLoading(false);
      } catch (error) {
        console.error("Failed to fetch flashcards:", error);
        setLoading(false);
      }
    };

    const setupSocket = () => {
      const newSocket = io({
        path: "/api/socket",
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
        transports: ["websocket", "polling"],
      });

      newSocket.on("connect", () => {
        console.log("✅ Connected to socket server");
        
        // Fetch initial room data
        const fetchInitialRoomData = async () => {
          try {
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
              console.log("Initial room data:", data.room.players);
              setPlayers(data.room.players);
            }
          } catch (error) {
            console.error("Failed to fetch initial room data:", error);
          }
        };

        fetchInitialRoomData();
        
        // Join room with creator info
        newSocket.emit("join_room", {
          roomId,
          playerName,
          playerId,
          isCreator,
          playerScore: 0,
        });
      });

      // Handle player joined (lobby updates)
      newSocket.on("player_joined", (data: { players: Player[] }) => {
        console.log("👥 Player joined:", data);
        setPlayers(data.players || []);
      });

      // Handle game started (transition from lobby to game)
      newSocket.on("game_started", (data: { players: Player[] }) => {
        console.log("🎮 [GAME_STARTED EVENT] Received from socket server:", data);
        console.log("🎮 Transitioning to game screen - setting gameStarted=true, inLobby=false");
        setGameStarted(true);
        setInLobby(false);
        setPlayers(data.players || []);
        setCurrentIndex(0);
      });

      // Handle score updated
      newSocket.on("score_updated", (data: { players: Player[] }) => {
        console.log("Score updated:", data);
        setPlayers(data.players || []);
      });

      // Handle game completed
      newSocket.on("game_completed", () => {
        console.log("Game completed");
        setGameFinished(true);
      });

      // Handle player left
      newSocket.on("player_left", (data: { players: Player[] }) => {
        console.log("Player left:", data);
        setPlayers(data.players || []);
      });

      setSocket(newSocket);
    };

    fetchCards();
    setupSocket();

    return () => {
      // Cleanup
    };
  }, [roomId, playerName, playerId, isCreator, category]);

  // The previous implementation polled /api/rooms every 500ms to detect a
  // lobby → game transition that arrived between socket reconnects. That
  // workaround is no longer needed: the server now emits `game_started`
  // directly from the App Router START_GAME handler via SocketBridge, so
  // every lobby-state client receives the event without polling.

  // If still in lobby, show GameLobby component
  if (inLobby && !gameStarted) {
    return (
      <GameLobby
        roomId={roomId}
        playerId={playerId}
        playerName={playerName}
        isCreator={isCreator}
        category={category}
        roomCode={roomCode}
        socket={socket}
        onStartGame={() => {
          setGameStarted(true);
          setInLobby(false);
        }}
        onLeave={onLeave}
      />
    );
  }

  const handleSelectAnswer = (option: string) => {
    const card = cards[currentIndex];
    if (!card) return;
    // Authoritative per-card idempotency — re-clicks on the same card after
    // any number of re-renders are no-ops.
    if (answersByCard[card.id]) return;
    setAnswersByCard((prev) => ({ ...prev, [card.id]: option }));
    if (socket) {
      // Server is now the score authority. Client only reports
      // (cardId, isCorrect); the server tracks answeredCards and computes
      // score = count of correct answers, idempotently.
      socket.emit("answer_selected", {
        roomId,
        playerId,
        cardId: card.id,
        isCorrect: option === card.answer,
      });
    }
  };

  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      // Per-player navigation. No need to reset selection state — it's
      // keyed by cardId, so moving to a new card naturally surfaces the
      // unanswered slot for that card.
      setCurrentIndex(currentIndex + 1);
    } else {
      // Game finished - notify socket server
      if (socket) {
        socket.emit("game_finished", {
          roomId,
          playerId,
          finalScore: players.find((p) => p.id === playerId)?.score || 0,
        });
      }
      setGameFinished(true);
    }
  };

  const handleLeave = () => {
    if (socket) {
      socket.emit("leave_room", {
        roomId,
        playerId,
      });
      socket.disconnect();
    }
    onLeave();
  };

  const resetGame = () => {
    setCurrentIndex(0);
    setGameFinished(false);
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">Loading multiplayer game...</p>
      </main>
    );
  }

  const currentCard = cards[currentIndex];

  // Game Finished Screen
  if (gameFinished) {
    const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
    const playerRank = sortedPlayers.findIndex((p) => p.id === playerId) + 1;

    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-3xl"
        >
          <div className="glassmorphism p-8 rounded-2xl text-center mb-8">
            <h2 className="text-4xl font-bold mb-2">Game Over! 🎊</h2>
            <p className="text-gray-400">Quiz round completed</p>
          </div>

          {/* Leaderboard */}
          <div className="glassmorphism p-8 rounded-2xl mb-8">
            <div className="flex items-center gap-2 mb-6">
              <Trophy className="w-6 h-6 text-yellow-400" />
              <h3 className="text-2xl font-bold">Final Scores</h3>
            </div>

            <div className="space-y-3">
              {sortedPlayers.map((player, index) => (
                <motion.div
                  key={player.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`p-4 rounded-lg flex items-center justify-between ${
                    player.id === playerId
                      ? "bg-purple-500/20 border-2 border-purple-500/50"
                      : "bg-white/[0.05] border border-white/10"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center font-bold">
                      {index + 1}
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-white">
                        {player.name}
                        {player.id === playerId && (
                          <span className="ml-2 text-sm text-purple-300">(You)</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-purple-300">
                      {player.score}
                    </p>
                    <p className="text-xs text-gray-400">
                      {cards.length > 0 ? ((player.score / cards.length) * 100).toFixed(0) : 0}%
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Your Result */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glassmorphism p-6 rounded-2xl text-center mb-8"
          >
            <p className="text-gray-400 mb-2">Your Rank</p>
            <p className={`text-5xl font-bold mb-2 ${
              playerRank === 1
                ? "text-yellow-400"
                : playerRank === 2
                  ? "text-gray-300"
                  : playerRank === 3
                    ? "text-orange-400"
                    : "text-purple-400"
            }`}>
              #{playerRank}
            </p>
            <p className="text-gray-400">out of {players.length} players</p>
          </motion.div>

          {/* Actions */}
          <div className="flex gap-4">
            <motion.button
              onClick={resetGame}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
            >
              <RotateCcw className="w-5 h-5" />
              Play Again
            </motion.button>

            <motion.button
              onClick={handleLeave}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex-1 py-3 glassmorphism hover:bg-white/[0.08] rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
            >
              <LogOut className="w-5 h-5" />
              Exit
            </motion.button>
          </div>
        </motion.div>
      </main>
    );
  }

  // Active Game Screen
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-full max-w-5xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">{category}</h1>
            <p className="text-gray-400 text-sm mt-1">Multiplayer Battle</p>
          </div>
          <div className="glassmorphism px-4 py-3 rounded-lg flex items-center gap-3">
            <Users className="w-5 h-5 text-purple-400" />
            <span className="font-bold text-white">{players.length} players</span>
          </div>
        </div>

        {/* Player Scores - Real-time updating */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-8">
          {players.map((player) => (
            <motion.div
              key={player.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`glassmorphism p-4 rounded-lg text-center transition-all ${
                player.id === playerId ? "ring-2 ring-purple-500 bg-purple-500/10" : ""
              }`}
            >
              <p className="text-sm text-gray-400 mb-1">
                {player.id === playerId ? "You" : "Player"}
              </p>
              <p className="text-white font-bold mb-2 truncate">{player.name}</p>
              <p className="text-2xl font-bold text-purple-300">{player.score}</p>
              {player.answered && (
                <p className="text-xs text-green-400 mt-2">✓ Answered</p>
              )}
            </motion.div>
          ))}
        </div>

        {/* Progress */}
        <div className="mb-12">
          <ProgressBar current={currentIndex + 1} total={cards.length} />
        </div>

        {/* Flashcard */}
        <div className="mb-12">
          {currentCard && (
            <FlashCard
              question={currentCard.question}
              answer={currentCard.answer}
              category={currentCard.category}
              difficulty={currentCard.difficulty}
              options={currentOptions}
              selectedAnswer={currentSelection}
              onSelectAnswer={handleSelectAnswer}
            />
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-center gap-4">
          <motion.button
            onClick={handleNext}
            disabled={!answerSelected}
            whileHover={answerSelected ? { scale: 1.05 } : {}}
            whileTap={answerSelected ? { scale: 0.95 } : {}}
            className={`px-8 py-3 rounded-lg font-bold flex items-center gap-2 transition-all ${
              answerSelected
                ? "bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 cursor-pointer"
                : "bg-gray-500/50 text-gray-400 cursor-not-allowed"
            }`}
          >
            {currentIndex < cards.length - 1 ? (
              <>
                Next <ChevronRight className="w-5 h-5" />
              </>
            ) : (
              "Finish"
            )}
          </motion.button>

          <motion.button
            onClick={handleLeave}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-3 glassmorphism hover:bg-white/[0.08] rounded-lg font-bold flex items-center gap-2 transition-all"
          >
            <LogOut className="w-5 h-5" />
            Leave
          </motion.button>
        </div>

        {/* Card Counter */}
        <div className="mt-8 text-center text-gray-400">
          Card {currentIndex + 1} of {cards.length}
        </div>
      </motion.div>
    </main>
  );
}
