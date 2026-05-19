// Core engine types. Kept deliberately small so swapping the backend
// (JSON → SQLite → Redis → Postgres) is a localized change.

export type CollectionName = string;
export type RecordKey = string | number;

export type Layout =
  | { kind: "single-file"; file: string }            // one JSON object for the whole collection
  | { kind: "per-record"; dir: string }              // one file per record, keyed by id
  | { kind: "per-shard"; dir: string; shardOf: (id: RecordKey) => string }; // one file per shard

export interface IndexDef<T> {
  name: string;
  unique?: boolean;
  // Returns one or more keys this record contributes to the index.
  // For composite uniques, return a single deterministic key string.
  extract(record: T): string | string[] | null;
}

export interface CollectionConfig<T> {
  name: CollectionName;
  layout: Layout;
  primaryKey: (record: T) => RecordKey;
  indexes?: IndexDef<T>[];
}

export type WalOp =
  | { op: "PUT"; collection: CollectionName; key: RecordKey; before: unknown; after: unknown }
  | { op: "DELETE"; collection: CollectionName; key: RecordKey; before: unknown };

export interface WalRecord {
  lsn: number;
  txnId: string;
  phase: "BEGIN" | "OP" | "COMMIT" | "ABORT";
  ts: number;
  payload?: WalOp;
  checksum?: string;
}

export class StorageError extends Error {
  constructor(message: string, public code: string, public cause?: unknown) {
    super(message);
    this.name = "StorageError";
  }
}

export class UniqueConstraintError extends StorageError {
  constructor(collection: string, indexName: string, key: string) {
    super(
      `Unique constraint violated on ${collection}.${indexName} for key "${key}"`,
      "UNIQUE_VIOLATION"
    );
  }
}

export class NotFoundError extends StorageError {
  constructor(collection: string, key: RecordKey) {
    super(`Record not found: ${collection}/${String(key)}`, "NOT_FOUND");
  }
}

export class LockTimeoutError extends StorageError {
  constructor(key: string, timeoutMs: number) {
    super(`Lock timeout (${timeoutMs}ms) on ${key}`, "LOCK_TIMEOUT");
  }
}
