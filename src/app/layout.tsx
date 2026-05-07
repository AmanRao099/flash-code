import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flash-Code | Learn Web Development",
  description:
    "Interactive flashcard-based quiz system for learning web development concepts",
  keywords:
    "flashcards, learning, web development, quiz, React, Next.js, TypeScript",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-gradient-to-br from-dark-200 to-dark-100">
        {children}
      </body>
    </html>
  );
}
