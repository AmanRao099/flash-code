// Repository contracts. Routes depend ONLY on these — never on Collection,
// never on Prisma, never on the FS adapter. Swapping JSON → SQLite tomorrow
// is a single binding change in `container.ts`.

import { FlashCard, GameRoom, GameStatus, Player } from "./types";

export interface IFlashCardRepository {
  listAll(orderBy?: "id" | "category"): Promise<FlashCard[]>;
  listByCategory(category: string): Promise<FlashCard[]>;
  create(input: Omit<FlashCard, "id" | "createdAt" | "updatedAt">): Promise<FlashCard>;
  count(): Promise<number>;
}

export interface RoomWithPlayers extends GameRoom {
  players: Player[];
}

export interface CreateRoomInput {
  name?: string;
  category: string;
  maxPlayers: number;
  creatorName: string;
  expiresAt: Date;
  generateCode: () => string;
}

export interface CreateRoomResult {
  room: GameRoom;
  creator: Player;
}

export interface IGameRoomRepository {
  findById(id: string): Promise<GameRoom | null>;
  findByIdWithPlayers(id: string): Promise<RoomWithPlayers | null>;
  findByCode(code: string): Promise<GameRoom | null>;
  findByCodeWithPlayers(code: string): Promise<RoomWithPlayers | null>;
  createWithCreator(input: CreateRoomInput): Promise<CreateRoomResult>;
  updateStatus(
    id: string,
    gameStatus: GameStatus,
    currentCardIndex?: number
  ): Promise<GameRoom>;
  startGame(id: string, byPlayerId: string): Promise<RoomWithPlayers>;
  delete(id: string): Promise<void>;
  sweepExpired(now: Date): Promise<string[]>;
}

export interface IPlayerRepository {
  listByRoom(roomId: string): Promise<Player[]>;
  create(input: { roomId: string; name: string }): Promise<Player>;
  updateScore(id: string, score: number, answered: boolean): Promise<Player>;
  delete(id: string): Promise<void>;
}
