// Composition root: builds the engine, registers collections, wires
// repositories, and exposes lazy singletons. Stored on globalThis so
// Next.js HMR doesn't re-bootstrap the engine on every save (which would
// race with in-flight requests and leak open file handles).

import { join } from "path";
import { Collection, IndexDef, StorageEngine } from "./engine";
import {
  IFlashCardRepository,
  IGameRoomRepository,
  IPlayerRepository,
} from "./repositories/interfaces";
import { FlashCard, GameRoom, Player } from "./repositories/types";
import { JsonFlashCardRepository } from "./repositories/json/JsonFlashCardRepository";
import { JsonGameRoomRepository } from "./repositories/json/JsonGameRoomRepository";
import { JsonPlayerRepository } from "./repositories/json/JsonPlayerRepository";
import { RoomStateManager } from "./runtime/RoomStateManager";
import seedFlashcards from "./seed/flashcards.json";

interface Container {
  engine: StorageEngine;
  flashCards: IFlashCardRepository;
  gameRooms: IGameRoomRepository;
  players: IPlayerRepository;
  roomState: RoomStateManager;
}

interface ContainerGlobal {
  __storageContainer?: Promise<Container>;
}

function resolveRoot(): string {
  if (process.env.STORAGE_ROOT && process.env.STORAGE_ROOT.length > 0) {
    return process.env.STORAGE_ROOT;
  }
  return join(process.cwd(), "data");
}

// FlashCard index definitions.
const flashCardIndexes: IndexDef<FlashCard & Record<string, unknown>>[] = [
  {
    name: "by-category",
    extract: (r) => String(r.category).toLowerCase(), // case-insensitive lookup
  },
];

// GameRoom indexes — `by-code` is unique to enforce the existing schema's
// `@unique` constraint on code.
const gameRoomIndexes: IndexDef<GameRoom & Record<string, unknown>>[] = [
  {
    name: "by-code",
    unique: true,
    extract: (r) => String(r.code).toUpperCase(),
  },
  { name: "by-status", extract: (r) => String(r.gameStatus) },
];

// Player indexes — `by-room-name` is the composite UNIQUE replacing
// Prisma's `@@unique([roomId, name])`.
const playerIndexes: IndexDef<Player & Record<string, unknown>>[] = [
  { name: "by-room", extract: (r) => String(r.roomId) },
  {
    name: "by-room-name",
    unique: true,
    extract: (r) => `${String(r.roomId)}:${String(r.name)}`,
  },
];

async function bootstrap(): Promise<Container> {
  const root = resolveRoot();
  const engine = await StorageEngine.create({ root });

  // Register collections BEFORE recovery — replay needs the layouts.
  const flashCardCollection = engine.registerCollection<FlashCard & Record<string, unknown>>({
    name: "cards",
    layout: { kind: "single-file", file: "cards/flashcards.json" },
    primaryKey: (r) => r.id,
    indexes: flashCardIndexes,
  });

  const roomCollection = engine.registerCollection<GameRoom & Record<string, unknown>>({
    name: "rooms",
    layout: { kind: "per-record", dir: "rooms" },
    primaryKey: (r) => r.id,
    indexes: gameRoomIndexes,
  });

  // Players use per-record layout. Cascade delete fans out into N unlinks
  // (N = players per room, typically ≤4) which is acceptable, and avoids
  // the shardOf-can't-see-the-record problem of per-shard layouts.
  const playerCollection = engine.registerCollection<Player & Record<string, unknown>>({
    name: "players",
    layout: { kind: "per-record", dir: "players" },
    primaryKey: (r) => r.id,
    indexes: playerIndexes,
  });

  // Run WAL recovery: replays committed-but-unapplied transactions and
  // rotates the log so subsequent writes start clean.
  await engine.recover();

  // Seed FlashCards on first run only — checked by counting existing rows.
  // We seed OUTSIDE a txn for speed; this only runs once per fresh data dir
  // and the failure mode of a partial seed is acceptable (delete data dir
  // and retry).
  const existingCount = await flashCardCollection.listAll().then(a => a.length);
  if (existingCount === 0) {
    await seedFlashCards(engine, flashCardCollection);
  }

  const players = new JsonPlayerRepository(engine, playerCollection);
  const gameRooms = new JsonGameRoomRepository(engine, roomCollection, playerCollection);
  const flashCards = new JsonFlashCardRepository(engine, flashCardCollection);
  const roomState = new RoomStateManager(gameRooms, players);

  return { engine, flashCards, gameRooms, players, roomState };
}

async function seedFlashCards(
  engine: StorageEngine,
  collection: Collection<FlashCard & Record<string, unknown>>
): Promise<void> {
  const seed = seedFlashcards as Array<Omit<FlashCard, "id" | "createdAt" | "updatedAt">>;
  let id = 0;
  for (const card of seed) {
    id = await engine.sequences.next("flashcards.id");
    const now = new Date().toISOString();
    const record: FlashCard = { id, ...card, createdAt: now, updatedAt: now };
    await engine.txn.withTxn(["cards"], async (txn) => {
      await collection.insert(txn, record as FlashCard & Record<string, unknown>);
    });
  }
}

export function getContainer(): Promise<Container> {
  const g = globalThis as unknown as ContainerGlobal;
  if (!g.__storageContainer) {
    g.__storageContainer = bootstrap().catch((err) => {
      // Reset so a subsequent request can retry — critical for dev where
      // an env-var typo shouldn't permanently wedge the process.
      delete g.__storageContainer;
      throw err;
    });
  }
  return g.__storageContainer;
}
