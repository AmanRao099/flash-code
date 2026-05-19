import { randomUUID } from "crypto";
import { Collection, StorageEngine, NotFoundError } from "../../engine";
import { IPlayerRepository } from "../interfaces";
import { Player } from "../types";

// Storage layout: per-shard (one file per roomId — `players/<roomId>.json`).
// This shard boundary matches the cascade boundary (DELETE_ROOM removes the
// whole shard), and any single player update rewrites only the players in
// their room (~4 records × ~200 bytes = ~1 KB rewrite).
//
// Composite uniqueness `(roomId, name)` is enforced through the `by-room-name`
// unique index, replacing Prisma's `@@unique([roomId, name])`.

export class JsonPlayerRepository implements IPlayerRepository {
  constructor(
    private engine: StorageEngine,
    private collection: Collection<Player & Record<string, unknown>>
  ) {}

  async listByRoom(roomId: string): Promise<Player[]> {
    const players = await this.collection.findByIndex("by-room", roomId);
    return players as Player[];
  }

  async create(input: { roomId: string; name: string }): Promise<Player> {
    const id = randomUUID();
    const now = new Date().toISOString();
    const player: Player = {
      id,
      name: input.name,
      score: 0,
      answered: false,
      correctAnswer: null,
      isReady: true,
      createdAt: now,
      updatedAt: now,
      roomId: input.roomId,
    };
    await this.engine.txn.withTxn(["players"], async (txn) => {
      await this.collection.insert(txn, player as Player & Record<string, unknown>);
    });
    return player;
  }

  async updateScore(id: string, score: number, answered: boolean): Promise<Player> {
    // Lock on the SHARD (roomId), not the record id — the players shard
    // file is keyed by roomId, so two concurrent score updates for the same
    // room would race on read-modify-write of that one file otherwise.
    const initial = (await this.collection.get(id)) as Player | null;
    if (!initial) throw new NotFoundError("players", id);
    return this.engine.txn.withTxn(["players"], async (txn) => {
      // Re-read inside the lock — the snapshot we took above may be stale.
      const before = (await this.collection.get(id)) as Player | null;
      if (!before) throw new NotFoundError("players", id);
      const updated = await this.collection.update(
        txn,
        id,
        {
          score,
          answered,
          updatedAt: new Date().toISOString(),
        } as Partial<Player & Record<string, unknown>>
      );
      return updated as Player;
    });
  }

  async delete(id: string): Promise<void> {
    const before = (await this.collection.get(id)) as Player | null;
    if (!before) return;
    await this.engine.txn.withTxn(["players"], async (txn) => {
      await this.collection.delete(txn, id);
    });
  }
}
