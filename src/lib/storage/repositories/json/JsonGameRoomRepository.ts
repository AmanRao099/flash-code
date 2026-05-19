import { randomUUID } from "crypto";
import { Collection, StorageEngine, NotFoundError, UniqueConstraintError } from "../../engine";
import {
  CreateRoomInput,
  CreateRoomResult,
  IGameRoomRepository,
  RoomWithPlayers,
} from "../interfaces";
import { GameRoom, GameStatus, Player } from "../types";

// Storage layout: one file per room (`rooms/<roomId>.json`). Score updates
// or status transitions thus rewrite ~500 bytes, not the entire roomset.
// Indexes maintained: by-code (unique), by-status (multi), by-expires-at
// (multi, used by the expiry sweeper).
//
// CRITICAL: the legacy CREATE flow did 3 sequential writes (room → player →
// room.update) with no transaction — a crash mid-sequence left `creatorId`
// as the `TEMP_xxx` placeholder. `createWithCreator` collapses that into a
// single atomic txn here; the placeholder is gone.

const MAX_CODE_ATTEMPTS = 16;

export class JsonGameRoomRepository implements IGameRoomRepository {
  constructor(
    private engine: StorageEngine,
    private roomCollection: Collection<GameRoom & Record<string, unknown>>,
    private playerCollection: Collection<Player & Record<string, unknown>>
  ) {}

  async findById(id: string): Promise<GameRoom | null> {
    return (await this.roomCollection.get(id)) as GameRoom | null;
  }

  async findByIdWithPlayers(id: string): Promise<RoomWithPlayers | null> {
    const room = await this.findById(id);
    if (!room) return null;
    const players = await this.playerCollection.findByIndex("by-room", id);
    return { ...room, players: players as Player[] };
  }

  async findByCode(code: string): Promise<GameRoom | null> {
    const room = await this.roomCollection.findOneByUniqueIndex(
      "by-code",
      code.toUpperCase()
    );
    return (room as GameRoom | null) ?? null;
  }

  async findByCodeWithPlayers(code: string): Promise<RoomWithPlayers | null> {
    const room = await this.findByCode(code);
    if (!room) return null;
    return this.findByIdWithPlayers(room.id);
  }

  async createWithCreator(input: CreateRoomInput): Promise<CreateRoomResult> {
    // Code-generation loop. We don't pre-check `findByCode` under no lock —
    // that's TOCTOU. Instead, we let the unique index do its job inside the
    // txn and retry up to MAX_CODE_ATTEMPTS on collision.
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const code = input.generateCode().toUpperCase();
      const roomId = randomUUID();
      const creatorId = randomUUID();
      const now = new Date().toISOString();

      const room: GameRoom = {
        id: roomId,
        code,
        name: input.name ?? `Room ${code}`,
        category: input.category,
        maxPlayers: input.maxPlayers,
        currentCardIndex: 0,
        gameStatus: "LOBBY",
        creatorId,                             // set correctly on first write — no TEMP_ placeholder
        createdAt: now,
        updatedAt: now,
        expiresAt: input.expiresAt.toISOString(),
      };
      const creator: Player = {
        id: creatorId,
        name: input.creatorName,
        score: 0,
        answered: false,
        correctAnswer: null,
        isReady: true,
        createdAt: now,
        updatedAt: now,
        roomId,
      };

      try {
        await this.engine.txn.withTxn(
          ["rooms", "players"],
          async (txn) => {
            await this.roomCollection.insert(
              txn,
              room as GameRoom & Record<string, unknown>
            );
            await this.playerCollection.insert(
              txn,
              creator as Player & Record<string, unknown>
            );
          }
        );
        return { room, creator };
      } catch (err) {
        if (err instanceof UniqueConstraintError) {
          lastErr = err;
          continue; // collision on `code` — regenerate and retry
        }
        throw err;
      }
    }
    throw lastErr ?? new Error("Failed to allocate unique room code after retries");
  }

  async updateStatus(
    id: string,
    gameStatus: GameStatus,
    currentCardIndex?: number
  ): Promise<GameRoom> {
    return this.engine.txn.withTxn(["rooms"], async (txn) => {
      const patch: Partial<GameRoom> = {
        gameStatus,
        updatedAt: new Date().toISOString(),
      };
      if (currentCardIndex !== undefined) patch.currentCardIndex = currentCardIndex;
      const updated = await this.roomCollection.update(
        txn,
        id,
        patch as Partial<GameRoom & Record<string, unknown>>
      );
      return updated as GameRoom;
    });
  }

  async startGame(id: string, byPlayerId: string): Promise<RoomWithPlayers> {
    return this.engine.txn.withTxn(["rooms"], async (txn) => {
      const room = (await this.roomCollection.get(id)) as GameRoom | null;
      if (!room) throw new NotFoundError("rooms", id);
      if (room.creatorId !== byPlayerId) {
        throw new Error("Only room creator can start the game");
      }
      const updated = await this.roomCollection.update(
        txn,
        id,
        { gameStatus: "IN_PROGRESS", currentCardIndex: 0, updatedAt: new Date().toISOString() } as Partial<GameRoom & Record<string, unknown>>
      );
      const players = await this.playerCollection.findByIndex("by-room", id);
      return { ...(updated as GameRoom), players: players as Player[] };
    });
  }

  async delete(id: string): Promise<void> {
    await this.engine.txn.withTxn(
      [`rooms:${id}`, `players:${id}`],
      async (txn) => {
        // Cascade: drop all players for this room first.
        const players = (await this.playerCollection.findByIndex("by-room", id)) as Player[];
        for (const p of players) {
          await this.playerCollection.delete(txn, p.id);
        }
        await this.roomCollection.delete(txn, id);
      }
    );
  }

  async sweepExpired(now: Date): Promise<string[]> {
    // Linear scan acceptable: rooms expire after 24h and active count is
    // small. If the dataset grows, replace with a sorted by-expires-at
    // index walk.
    const all = (await this.roomCollection.listAll()) as GameRoom[];
    const expired = all.filter(r => new Date(r.expiresAt) < now);
    const ids: string[] = [];
    for (const r of expired) {
      await this.delete(r.id);
      ids.push(r.id);
    }
    return ids;
  }
}
