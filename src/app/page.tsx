"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, RotateCcw, Brain, Users, Gamepad2 } from "lucide-react";
import FlashCard from "@/components/FlashCard";
import ProgressBar from "@/components/ProgressBar";
import CategoryCard from "@/components/CategoryCard";
import MultiplayerLobby from "@/components/MultiplayerLobby";
import MultiplayerGame from "@/components/MultiplayerGame";
import { generateQuizOptions } from "@/lib/quizOptions";

interface FlashCardData {
  id: number;
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

const CATEGORIES = [
  {
    title: "React",
    description: "Core React concepts and hooks",
  },
  {
    title: "Next.js",
    description: "Server components and API routes",
  },
  {
    title: "TypeScript",
    description: "Type system and interfaces",
  },
  {
    title: "Database",
    description: "SQL and database design",
  },
];

export default function Home() {
  const [cards, setCards] = useState<FlashCardData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [answeredCards, setAnsweredCards] = useState<Set<number>>(
    new Set()
  );
  // Selection keyed by card id — survives renders, prevents double-scoring
  // if the user clicks twice before React commits.
  const [selectionsByCard, setSelectionsByCard] = useState<Record<number, string>>({});
  const [gameMode, setGameMode] = useState<"menu" | "single" | "multiplayer-lobby" | "multiplayer-game">("menu");
  const [multiplayerData, setMultiplayerData] = useState<{ roomId: string; playerName: string; playerId: string; category: string; isCreator: boolean; roomCode: string } | null>(null);

  // Fetch flashcards based on selected category
  useEffect(() => {
    const fetchCards = async () => {
      setLoading(true);
      try {
        const url = selectedCategory
          ? `/api/cards?category=${selectedCategory}`
          : "/api/cards";
        const response = await fetch(url);
        const data = await response.json();
        setCards(data);
        setCurrentIndex(0);
        setScore(0);
        setAnsweredCards(new Set());
        setSelectionsByCard({});
        setShowResults(false);
      } catch (error) {
        console.error("Failed to fetch flashcards:", error);
      } finally {
        setLoading(false);
      }
    };

    if (selectedCategory) {
      fetchCards();
    }
  }, [selectedCategory]);

  const handleCategorySelect = (category: string) => {
    setSelectedCategory(category === selectedCategory ? null : category);
  };

  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowResults(true);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleCardAnswered = () => {
    const newAnswered = new Set(answeredCards);
    newAnswered.add(cards[currentIndex].id);
    setAnsweredCards(newAnswered);

    // Randomly increment score when card is answered
    if (Math.random() > 0.5) {
      setScore(score + 1);
    }
  };

  const handleReset = () => {
    setSelectedCategory(null);
    setCurrentIndex(0);
    setScore(0);
    setAnsweredCards(new Set());
    setSelectionsByCard({});
    setShowResults(false);
    setCards([]);
  };

  const handleMultiplayerStart = (roomId: string, playerId: string, playerName: string, category: string, isCreator: boolean, roomCode: string) => {
    setMultiplayerData({
      roomId,
      playerName,
      playerId,
      category,
      isCreator,
      roomCode,
    });
    setGameMode("multiplayer-game");
  };

  const handleMultiplayerLeave = () => {
    setMultiplayerData(null);
    setGameMode("menu");
  };

  const handleBackToMenu = () => {
    setGameMode("menu");
  };

  const currentCard = cards[currentIndex];
  const categoryCounts = CATEGORIES.map((cat) => ({
    ...cat,
    count: cards.filter((c) => c.category === cat.title).length,
  }));

  // Deterministic, memoized options for the current card. Replaces the
  // inline Math.random-based generator that (a) reshuffled buttons on
  // every render, (b) infinite-looped on small datasets like the
  // 2-card TypeScript category.
  const currentOptions = useMemo(() => {
    if (!currentCard) return [] as string[];
    return generateQuizOptions(currentCard, cards);
  }, [currentCard, cards]);
  const currentSelection = currentCard ? selectionsByCard[currentCard.id] ?? null : null;

  // Game Mode Selection
  if (gameMode === "menu") {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl"
        >
          {/* Header */}
          <div className="text-center mb-12">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2 }}
              className="flex items-center justify-center gap-3 mb-4"
            >
              <Brain className="w-10 h-10 text-blue-400" />
              <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Flash-Code
              </h1>
            </motion.div>
            <p className="text-gray-400 text-lg">
              Master web development concepts with beautiful flashcards
            </p>
          </div>

          {/* Game Mode Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            {/* Single Player */}
            <motion.button
              onClick={() => setGameMode("single")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="p-8 glassmorphism rounded-2xl hover:bg-white/[0.08] transition-all group"
            >
              <div className="flex items-center justify-between mb-4">
                <Gamepad2 className="w-10 h-10 text-blue-400" />
                <span className="text-xs font-bold px-3 py-1 bg-blue-500/20 rounded-full text-blue-300 border border-blue-500/30">
                  SOLO
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3 text-left">
                Single Player
              </h3>
              <p className="text-gray-400 text-left">
                Learn at your own pace. Perfect for practicing and mastering concepts.
              </p>
            </motion.button>

            {/* Multiplayer */}
            <motion.button
              onClick={() => setGameMode("multiplayer-lobby")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="p-8 glassmorphism rounded-2xl hover:bg-white/[0.08] transition-all group"
            >
              <div className="flex items-center justify-between mb-4">
                <Users className="w-10 h-10 text-purple-400" />
                <span className="text-xs font-bold px-3 py-1 bg-purple-500/20 rounded-full text-purple-300 border border-purple-500/30">
                  NEW
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3 text-left">
                Multiplayer Battle
              </h3>
              <p className="text-gray-400 text-left">
                Challenge friends in real-time quizzes. Compete and climb the leaderboard!
              </p>
            </motion.button>
          </div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-center text-gray-400 text-sm"
          >
            <p>Choose your game mode to begin learning and competing!</p>
          </motion.div>
        </motion.div>
      </main>
    );
  }

  // Multiplayer Lobby
  if (gameMode === "multiplayer-lobby") {
    return (
      <MultiplayerLobby
        onStartGame={handleMultiplayerStart}
        onBack={handleBackToMenu}
      />
    );
  }

  // Multiplayer Game
  if (gameMode === "multiplayer-game" && multiplayerData) {
    return (
      <MultiplayerGame
        roomId={multiplayerData.roomId}
        playerName={multiplayerData.playerName}
        playerId={multiplayerData.playerId}
        category={multiplayerData.category}
        isCreator={multiplayerData.isCreator}
        roomCode={multiplayerData.roomCode}
        onLeave={handleMultiplayerLeave}
      />
    );
  }

  // Single Player Mode
  if (gameMode !== "single") {
    return null; // Should not reach here
  }

  // Selection Screen
  if (!selectedCategory || cards.length === 0) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl"
        >
          {/* Back Button */}
          <button
            onClick={() => {
              setGameMode("menu");
              setSelectedCategory(null);
            }}
            className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            Back to Menu
          </button>

          {/* Header */}
          <div className="text-center mb-12">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2 }}
              className="flex items-center justify-center gap-3 mb-4"
            >
              <Brain className="w-10 h-10 text-blue-400" />
              <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Flash-Code
              </h1>
            </motion.div>
            <p className="text-gray-400 text-lg">
              Master web development concepts with beautiful flashcards
            </p>
          </div>

          {/* Category Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categoryCounts.map((category, index) => (
              <motion.div
                key={category.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * (index + 1) }}
              >
                <CategoryCard
                  title={category.title}
                  description={category.description}
                  count={category.count}
                  isSelected={selectedCategory === category.title}
                  onClick={() => handleCategorySelect(category.title)}
                />
              </motion.div>
            ))}
          </div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-12 text-center text-gray-400 text-sm"
          >
            <p>Select a category to begin learning. Click to flip cards!</p>
          </motion.div>
        </motion.div>
      </main>
    );
  }

  // Results Screen
  if (showResults) {
    const accuracy = Math.round((score / cards.length) * 100);
    const resultColor =
      accuracy >= 80 ? "text-green-400" : accuracy >= 50 ? "text-yellow-400" : "text-red-400";

    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md glassmorphism p-8 text-center"
        >
          <h2 className="text-3xl font-bold mb-6">Quiz Complete! 🎉</h2>

          <div className="mb-8">
            <p className="text-gray-400 mb-2">Your Score</p>
            <p className={`text-5xl font-bold ${resultColor}`}>
              {accuracy}%
            </p>
            <p className="text-gray-400 mt-2">
              {score} out of {cards.length} cards
            </p>
          </div>

          <div className="mb-8 p-4 glassmorphism-dark rounded-lg">
            <p className="text-gray-300">
              {accuracy >= 80
                ? "Excellent work! You've mastered this category. 🌟"
                : accuracy >= 50
                  ? "Good effort! Review the concepts and try again. 💪"
                  : "Keep practicing! You'll improve with more attempts. 📚"}
            </p>
          </div>

          <button
            onClick={handleReset}
            className="w-full py-3 px-6 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            Try Another Category
          </button>
        </motion.div>
      </main>
    );
  }

  // Learning Screen
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-full max-w-4xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="text-3xl font-bold text-white">
              {selectedCategory}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Learning web development concepts
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-400">Cards Learned</p>
            <p className="text-2xl font-bold text-blue-400">{score}</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-12">
          <ProgressBar current={currentIndex + 1} total={cards.length} />
        </div>

        {/* Flashcard */}
        <div className="mb-12">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <p className="text-gray-400">Loading flashcards...</p>
            </div>
          ) : (
            <FlashCard
              question={currentCard.question}
              answer={currentCard.answer}
              category={currentCard.category}
              difficulty={currentCard.difficulty}
              options={currentOptions}
              selectedAnswer={currentSelection}
              onFlip={handleCardAnswered}
              onSelectAnswer={(option) => {
                if (selectionsByCard[currentCard.id]) return; // idempotent per card
                const isCorrect = option === currentCard.answer;
                setSelectionsByCard((prev) => ({ ...prev, [currentCard.id]: option }));
                if (isCorrect) {
                  // Use functional setState to avoid stale-closure double-counting.
                  setScore((s) => s + 1);
                  setAnsweredCards((prev) => {
                    const next = new Set(prev);
                    next.add(currentCard.id);
                    return next;
                  });
                }
              }}
            />
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className="p-3 glassmorphism rounded-lg hover:bg-white/[0.08] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <motion.button
            onClick={handleNext}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-3 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 rounded-lg font-bold flex items-center gap-2 transition-all"
          >
            {currentIndex === cards.length - 1 ? (
              <>
                <span>Finish Quiz</span>
              </>
            ) : (
              <>
                <span>Next Card</span>
                <ChevronRight className="w-5 h-5" />
              </>
            )}
          </motion.button>

          <button
            onClick={() => {
              setGameMode("menu");
              handleReset();
            }}
            className="p-3 glassmorphism rounded-lg hover:bg-white/[0.08] transition-all"
            title="Back to menu"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        </div>
      </motion.div>
    </main>
  );
}
