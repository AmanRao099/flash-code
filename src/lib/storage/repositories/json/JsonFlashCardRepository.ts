import { Collection, StorageEngine } from "../../engine";
import { IFlashCardRepository } from "../interfaces";
import { FlashCard } from "../types";

// Storage layout: single JSON file (`cards/flashcards.json`) keyed by id.
// FlashCards are read-mostly and the total dataset fits easily in RAM, so
// the full set lives in the collection's cache after first access.
const SEQ_NAME = "flashcards.id";

export class JsonFlashCardRepository implements IFlashCardRepository {
  constructor(
    private engine: StorageEngine,
    private collection: Collection<FlashCard & Record<string, unknown>>
  ) {}

  async listAll(orderBy: "id" | "category" = "category"): Promise<FlashCard[]> {
    const all = (await this.collection.listAll()) as FlashCard[];
    if (orderBy === "id") return all.slice().sort((a, b) => a.id - b.id);
    return all.slice().sort((a, b) => a.category.localeCompare(b.category));
  }

  async listByCategory(category: string): Promise<FlashCard[]> {
    // Case-insensitive match — Prisma equivalent was `mode: "insensitive"`.
    const idx = await this.collection.findByIndex("by-category", category.toLowerCase());
    return (idx as FlashCard[]).slice().sort((a, b) => a.id - b.id);
  }

  async create(input: Omit<FlashCard, "id" | "createdAt" | "updatedAt">): Promise<FlashCard> {
    // Sequence allocation under its own lock to avoid contention with row
    // writes. The actual row insert is its own short txn.
    const id = await this.engine.locks.withLock(`_seq:${SEQ_NAME}`, () =>
      this.engine.sequences.next(SEQ_NAME)
    );
    const now = new Date().toISOString();
    const record: FlashCard = { id, ...input, createdAt: now, updatedAt: now };

    // Collection-level lock: serializes all writes to `cards` so the shared
    // in-memory index payload can't be mutated by another txn between our
    // applyDelta and our commit (which would corrupt rollback restore).
    await this.engine.txn.withTxn(["cards"], async (txn) => {
      await this.collection.insert(txn, record as FlashCard & Record<string, unknown>);
    });
    return record;
  }

  async count(): Promise<number> {
    return (await this.collection.listAll()).length;
  }
}
