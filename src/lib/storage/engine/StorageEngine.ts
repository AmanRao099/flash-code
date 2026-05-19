// StorageEngine is the public facade. Routes and repositories never reach
// past it. Construction is via `create()` which wires together every
// subsystem and runs WAL recovery — the engine is unsafe to use before
// `bootstrap()` resolves.

import { FsAdapter } from "./FsAdapter";
import { LockManager } from "./LockManager";
import { Wal } from "./Wal";
import { IndexManager } from "./IndexManager";
import { TransactionManager, Transaction } from "./TransactionManager";
import { Collection } from "./Collection";
import { Sequences } from "./Sequences";
import { CollectionConfig, StorageError, WalOp } from "./types";
import { join } from "path";

export interface EngineOptions {
  root: string;
}

export class StorageEngine {
  readonly fsa: FsAdapter;
  readonly locks: LockManager;
  readonly indexes: IndexManager;
  readonly wal: Wal;
  readonly txn: TransactionManager;
  readonly sequences: Sequences;
  readonly root: string;
  private collections = new Map<string, Collection<Record<string, unknown>>>();

  private constructor(opts: EngineOptions) {
    this.root = opts.root;
    this.fsa = new FsAdapter();
    this.locks = new LockManager();
    this.indexes = new IndexManager(this.root, this.fsa);
    this.wal = new Wal(this.root, this.fsa);
    this.sequences = new Sequences(this.root, this.fsa);
    this.txn = new TransactionManager(this.indexes, this.wal, this.locks, this.fsa, this.root);
  }

  static async create(opts: EngineOptions): Promise<StorageEngine> {
    const engine = new StorageEngine(opts);
    await engine.fsa.ensureDir(opts.root);
    await engine.fsa.ensureDir(join(opts.root, "_wal"));
    await engine.fsa.ensureDir(join(opts.root, "_indexes"));
    await engine.fsa.ensureDir(join(opts.root, "_meta"));
    return engine;
  }

  registerCollection<T extends Record<string, unknown>>(
    config: CollectionConfig<T>,
    cacheCapacity = 5000
  ): Collection<T> {
    const c = new Collection<T>(config, this.root, this.fsa, this.indexes, cacheCapacity);
    // Use a less-strict map type internally — the engine only needs to know
    // it has a Collection; the typed handle stays with the caller.
    this.collections.set(config.name, c as unknown as Collection<Record<string, unknown>>);
    this.txn.registerCollection(c as unknown as Collection<Record<string, unknown>>);
    return c;
  }

  collection(name: string): Collection<Record<string, unknown>> | undefined {
    return this.collections.get(name);
  }

  // Replay any committed-but-unapplied WAL entries onto the data files.
  // Must be called AFTER all collections are registered, since recovery
  // needs to know each collection's on-disk layout to compute paths.
  async recover(): Promise<void> {
    const manifest = await this.wal.getManifest();
    const ops = await this.wal.readCommittedOps(manifest.lastReplayedLSN);
    if (ops.length === 0) {
      // No-op case still rotates so we don't accumulate stale WAL between
      // restarts that did nothing.
      await this.wal.rotate();
      return;
    }

    // Replay through the transaction manager so indexes are rebuilt and the
    // on-disk file layout is honored.
    await this.txn.withTxn(["_recover"], async (txn: Transaction) => {
      for (const op of ops) {
        await this.applyRecoveryOp(txn, op);
      }
    });

    // Persist a new manifest covering everything we just replayed, then
    // rotate the WAL — recovery has produced a clean baseline.
    await this.wal.setManifest({
      version: manifest.version,
      lastReplayedLSN: manifest.lastReplayedLSN + ops.length + 1,
      schemaHash: manifest.schemaHash,
    });
    await this.wal.rotate();
  }

  private async applyRecoveryOp(txn: Transaction, op: WalOp): Promise<void> {
    const c = this.collections.get(op.collection);
    if (!c) {
      throw new StorageError(
        `Recovery for unregistered collection: ${op.collection}`,
        "UNKNOWN_COLLECTION"
      );
    }
    if (op.op === "PUT") {
      // Re-insert via the collection so indexes are updated. We use upsert
      // because the record may or may not still exist on disk depending on
      // exactly when the crash happened.
      await c.upsert(txn, op.after as Record<string, unknown>);
    } else {
      const key = op.key;
      await c.delete(txn, key);
    }
  }
}
