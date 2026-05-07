"use client";

import { motion } from "framer-motion";

interface ProgressBarProps {
  current: number;
  total: number;
}

export default function ProgressBar({ current, total }: ProgressBarProps) {
  const percentage = (current / total) * 100;

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-gray-300">Progress</span>
        <span className="text-sm font-bold text-blue-300">
          {current} / {total}
        </span>
      </div>

      <div className="w-full h-2 glassmorphism overflow-hidden rounded-full">
        <motion.div
          className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>

      <div className="mt-4 text-center">
        <p className="text-gray-400 text-sm">
          {total - current} card{total - current !== 1 ? "s" : ""} remaining
        </p>
      </div>
    </div>
  );
}
