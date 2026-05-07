"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";

interface FlashCardProps {
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  options: string[];
  onFlip?: () => void;
  onSelectAnswer?: (isCorrect: boolean) => void;
}

export default function FlashCard({
  question,
  answer,
  category,
  difficulty,
  options,
  onFlip,
  onSelectAnswer,
}: FlashCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  // Reset selectedAnswer when card changes
  useEffect(() => {
    setSelectedAnswer(null);
  }, [answer, options]);

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
    onFlip?.();
  };

  const handleSelectAnswer = (option: string) => {
    if (selectedAnswer) return; // Already selected
    
    const isCorrect = option === answer;
    setSelectedAnswer(option);
    onSelectAnswer?.(isCorrect);
  };

  const difficultyColors = {
    easy: "bg-green-500/20 border-green-500/30 text-green-300",
    medium: "bg-yellow-500/20 border-yellow-500/30 text-yellow-300",
    hard: "bg-red-500/20 border-red-500/30 text-red-300",
  };

  return (
    <div className="w-full flex gap-8 items-start">
      {/* Flashcard */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex-1"
      >
        <div
          onClick={handleFlip}
          className="flip-card cursor-pointer h-96 relative"
        >
          <motion.div
            className="flip-card-inner w-full h-full"
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ duration: 0.6 }}
            style={{ perspective: 1000 }}
          >
            {/* Front of card - Question */}
            <div
              className="flip-card-front w-full h-full p-8 flex flex-col justify-between glassmorphism absolute"
              style={{ backfaceVisibility: "hidden" }}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="text-sm font-semibold text-blue-300 px-3 py-1 bg-blue-500/20 rounded-full border border-blue-500/30">
                  {category}
                </span>
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${difficultyColors[difficulty]}`}
                >
                  {difficulty.toUpperCase()}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center">
                <h2 className="text-3xl font-bold text-center text-white leading-tight">
                  {question}
                </h2>
              </div>

              <p className="text-center text-gray-400 text-sm">
                Click to reveal answer
              </p>
            </div>

            {/* Back of card - Answer */}
            <div
              className="flip-card-back w-full h-full p-8 flex flex-col justify-between glassmorphism-dark absolute"
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="text-sm font-semibold text-purple-300 px-3 py-1 bg-purple-500/20 rounded-full border border-purple-500/30">
                  {category}
                </span>
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${difficultyColors[difficulty]}`}
                >
                  {difficulty.toUpperCase()}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center">
                <p className="text-2xl text-center text-white leading-relaxed">
                  {answer}
                </p>
              </div>

              <p className="text-center text-gray-400 text-sm">
                Click to reveal question
              </p>
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Multiple Choice Options - Right Side */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="w-80 glassmorphism p-6 rounded-2xl h-96 flex flex-col"
      >
        <h3 className="text-base font-bold text-white mb-5">Choose Answer:</h3>
        <div className="space-y-3 flex-1 overflow-y-auto pr-2">
          {options.map((option, index) => {
            return (
              <motion.button
                key={index}
                onClick={() => handleSelectAnswer(option)}
                disabled={selectedAnswer !== null}
                whileHover={selectedAnswer === null ? { scale: 1.02 } : {}}
                whileTap={selectedAnswer === null ? { scale: 0.98 } : {}}
                className={`w-full p-2.5 rounded-lg text-left font-medium transition-all text-xs leading-snug bg-white/[0.05] border border-white/20 text-white ${
                  selectedAnswer === null ? "hover:bg-white/[0.08] cursor-pointer" : "cursor-not-allowed opacity-50"
                }`}
              >
                <span className="line-clamp-2">{option}</span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
