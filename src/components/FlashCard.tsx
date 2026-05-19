"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";

// FlashCard is now a CONTROLLED component for option selection. The parent
// owns `selectedAnswer` and `onSelectAnswer` so that:
//   - The user's selection survives parent re-renders (e.g. when a
//     multiplayer `score_updated` event fires for another player).
//   - The parent can enforce per-card idempotency at one site.
//   - The same component works for single-player (local state) and
//     multiplayer (state lifted into the lobby/game container) without
//     branching internal logic.
//
// `isFlipped` remains internal — it's purely a presentation state on the
// question card and has no synchronization implications.

interface FlashCardProps {
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  options: string[];
  selectedAnswer: string | null;
  onSelectAnswer: (option: string) => void;
  onFlip?: () => void;
}

export default function FlashCard({
  question,
  answer,
  category,
  difficulty,
  options,
  selectedAnswer,
  onSelectAnswer,
  onFlip,
}: FlashCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  // Reset the flipped state ONLY when the question itself changes — never
  // on every parent rerender (which is what broke the previous version's
  // selection-reset effect on the `options` array reference).
  const prevQuestion = useRef(question);
  useEffect(() => {
    if (prevQuestion.current !== question) {
      setIsFlipped(false);
      prevQuestion.current = question;
    }
  }, [question]);

  const handleFlip = () => {
    setIsFlipped((v) => !v);
    onFlip?.();
  };

  const handleClick = (option: string) => {
    if (selectedAnswer) return;            // controlled idempotency guard
    onSelectAnswer(option);
  };

  const difficultyColors = {
    easy: "bg-green-500/20 border-green-500/30 text-green-300",
    medium: "bg-yellow-500/20 border-yellow-500/30 text-yellow-300",
    hard: "bg-red-500/20 border-red-500/30 text-red-300",
  };

  // Visual state per option: untouched / selected-correct / selected-wrong /
  // not-selected-but-this-is-correct (revealed after a wrong pick) / disabled.
  const optionStateClasses = (option: string): string => {
    if (!selectedAnswer) {
      return "bg-white/[0.05] border-white/20 text-white hover:bg-white/[0.08] cursor-pointer";
    }
    const isCorrect = option === answer;
    const isPicked = option === selectedAnswer;
    if (isPicked && isCorrect) {
      return "bg-green-500/25 border-green-400 text-green-100 cursor-not-allowed";
    }
    if (isPicked && !isCorrect) {
      return "bg-red-500/25 border-red-400 text-red-100 cursor-not-allowed";
    }
    if (!isPicked && isCorrect) {
      return "bg-green-500/15 border-green-500/60 text-green-200 cursor-not-allowed";
    }
    return "bg-white/[0.03] border-white/10 text-gray-400 cursor-not-allowed opacity-60";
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
          {options.map((option) => {
            const picked = option === selectedAnswer;
            const correct = selectedAnswer !== null && option === answer;
            return (
              <motion.button
                // Keying by content (not index) keeps button identity stable
                // even if the options array were ever to change order under
                // us — a defense-in-depth against the family of bugs we just
                // fixed.
                key={option}
                onClick={() => handleClick(option)}
                disabled={selectedAnswer !== null}
                whileHover={selectedAnswer === null ? { scale: 1.02 } : {}}
                whileTap={selectedAnswer === null ? { scale: 0.98 } : {}}
                className={`w-full p-2.5 rounded-lg text-left font-medium transition-all text-xs leading-snug border flex items-center justify-between gap-2 ${optionStateClasses(option)}`}
              >
                <span className="line-clamp-2 flex-1">{option}</span>
                {picked && correct && <Check className="w-4 h-4 shrink-0 text-green-300" />}
                {picked && !correct && <X className="w-4 h-4 shrink-0 text-red-300" />}
                {!picked && correct && <Check className="w-4 h-4 shrink-0 text-green-400/70" />}
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
