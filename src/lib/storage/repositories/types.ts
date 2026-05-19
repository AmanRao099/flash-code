// Domain types shared across repositories. Field shapes are chosen to match
// what the existing API routes serialize today — preserving the wire
// contract is non-negotiable.

export type GameStatus = "LOBBY" | "IN_PROGRESS" | "FINISHED";

export interface FlashCard {
  id: number;
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface GameRoom {
  id: string;
  code: string;
  name: string;
  category: string;
  maxPlayers: number;
  currentCardIndex: number;
  gameStatus: GameStatus;
  creatorId: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  expiresAt: string; // ISO
}

export interface Player {
  id: string;
  name: string;
  score: number;
  answered: boolean;
  correctAnswer: boolean | null;
  isReady: boolean;
  createdAt: string;
  updatedAt: string;
  roomId: string;
}

export interface GameSession {
  id: string;
  category: string;
  totalCards: number;
  finalRanking: string; // JSON array
  createdAt: string;
  updatedAt: string;
}
