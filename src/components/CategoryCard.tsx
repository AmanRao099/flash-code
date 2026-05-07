"use client";

import { motion } from "framer-motion";
import { BookOpen, Code2, Database } from "lucide-react";

interface CategoryCardProps {
  title: string;
  description: string;
  count?: number;
  isSelected?: boolean;
  onClick: () => void;
}

const categoryIcons: Record<string, React.ReactNode> = {
  React: <Code2 className="w-8 h-8" />,
  "Next.js": <Code2 className="w-8 h-8" />,
  TypeScript: <Code2 className="w-8 h-8" />,
  Database: <Database className="w-8 h-8" />,
};

export default function CategoryCard({
  title,
  description,
  count = 0,
  isSelected = false,
  onClick,
}: CategoryCardProps) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.98 }}
      className={`w-full text-left p-6 rounded-2xl transition-all duration-300 ${
        isSelected
          ? "glassmorphism bg-blue-500/20 border-blue-500/50"
          : "glassmorphism hover:bg-white/[0.08] hover:border-white/20"
      }`}
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="text-blue-400">
          {categoryIcons[title] || <BookOpen className="w-8 h-8" />}
        </div>
        {count > 0 && (
          <span className="text-xs font-bold px-2 py-1 bg-blue-500/30 rounded-full text-blue-200">
            {count} cards
          </span>
        )}
      </div>

      <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-gray-400">{description}</p>

      {isSelected && (
        <div className="mt-4 pt-4 border-t border-blue-500/30">
          <p className="text-xs font-semibold text-blue-300">
            ✓ Selected for learning
          </p>
        </div>
      )}
    </motion.button>
  );
}
