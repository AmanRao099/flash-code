// TransactionManager coordinates a multi-op write: WAL → locks → in-memory
// staging → atomic file writes → index persist. The transaction model is
// simple by design — there is no isolation between concurrent txns because
// LockManager serializes everything that contends. That matches the access
// patterns of this app (a few writers, few collections) and keeps the code
// reviewable.

import { Collection, TxnHandle } from "./Collection";
import { IndexManager, IndexPayload } from "./IndexManager";
import { LockManager } from "./LockManager";
import { Wal } from "./Wal";
import { FsAdapter } from "./FsAdapter";
import {
  CollectionName,
  RecordKey,
  StorageError,
  WalOp,
} from "./types";
import { join } from "path";

interface StagedOp {
  op: "PUT" | "DELETE";
  collection: CollectionName;
  key: RecordKey;
  before: unknown;
  after: unknown;
}

interface IndexSnapshot {
  collection: string;
  indexName: string;
  snap: IndexPayload | null;
}

export class Transaction implements TxnHandle {
  private ops: StagedOp[] = [];
  private indexSnapshots: IndexSnapshot[] = [];
  private _state: "open" | "committed" | "aborted" = "open";

  constructor(
    public readonly txnId: string,
    public readonly lsn: number,
    private mgr: TransactionManager
  ) {}

  get state(): "open" | "committed" | "aborted" { return this._state; }

  put(collection: string, key: RecordKey, before: unknown, after: unknown): void {
    this.ensureOpen();
    this.ops.push({ op: "PUT", collection, key, before, after });
  }

  delete(collection: string, key: RecordKey, before: unknown): void {
    this.ensureOpen();
    this.ops.push({ op: "DELETE", collection, key, before, after: null });
  }

  registerIndexSnapshot(collection: string, indexName: string): void {
    this.ensureOpen();
    const key = `${collection}.${indexName}`;
    if (this.indexSnapshots.some(s => `${s.collection}.${s.indexName}` === key)) return;
    this.indexSnapshots.push({
      collection,
      indexName,
      snap: this.mgr.indexes.snapshot(collection, indexName),
    });
  }

  async commit(): Promise<void> {
    this.ensureOpen();
    this._state = "committed";
    await this.mgr.commit(this);
  }

  async abort(reason?: unknown): Promise<void> {
    if (this._state !== "open") return;
    this._state = "aborted";
    await this.mgr.abort(this, reason);
  }

  getOps(): StagedOp[] {
    return this.ops;
  }

  getIndexSnapshots(): IndexSnapshot[] {
    return this.indexSnapshots;
  }

  private ensureOpen(): void {
    if (this._state !== "open") {
      throw new StorageError(`Transaction is ${this._state}`, "TXN_CLOSED");
    }
  }
}

export class TransactionManager {
  private collections = new Map<string, Collection<Record<string, unknown>>>();

  constructor(
    public readonly indexes: IndexManager,
    private wal: Wal,
    private locks: LockManager,
    private fsa: FsAdapter,
    private root: string
  ) {}

  registerCollection(c: Collection<Record<string, unknown>>): void {
    this.collections.set(c.config.name, c);
  }

  // Convenience: run `fn` inside a transaction, holding locks on the listed
  // collection keys. The keys are scoped strings — typically `<collection>:<id>`.
  async withTxn<T>(
    lockKeys: string[],
    fn: (txn: Transaction) => Promise<T>
  ): Promise<T> {
    return this.locks.withLocks(lockKeys, async () => {
      const { txnId, lsn } = this.wal.beginTxn();
      const txn = new Transaction(txnId, lsn, this);
      try {
        const result = await fn(txn);
        if (txn.state === "open") await txn.commit();
        return result;
      } catch (err) {
        await txn.abort(err);
        throw err;
      }
    });
  }

  async commit(txn: Transaction): Promise<void> {
    const ops = txn.getOps();
    if (ops.length === 0) {
      // Trivially committed — still log it so the WAL has a consistent record
      // of every txnId we issued.
      await this.wal.appendBegin(txn.txnId, txn.lsn);
      await this.wal.appendCommit(txn.txnId, []);
      return;
    }

    // 1. WAL: BEGIN + all OPs + COMMIT (which fsyncs).
    await this.wal.appendBegin(txn.txnId, txn.lsn);
    const walOps: WalOp[] = [];
    for (const op of ops) {
      const walOp: WalOp = op.op === "PUT"
        ? { op: "PUT", collection: op.collection, key: op.key, before: op.before, after: op.after }
        : { op: "DELETE", collection: op.collection, key: op.key, before: op.before };
      walOps.push(walOp);
      await this.wal.appendOp(txn.txnId, walOp);
    }
    await this.wal.appendCommit(txn.txnId, walOps);

    // 2. Apply ops to data files. Crash here is recoverable: WAL replay on
    //    next boot will redo any missed writes idempotently.
    await this.applyOps(ops);

    // 3. Persist index files for any indexes the txn touched.
    const written = new Set<string>();
    for (const snap of txn.getIndexSnapshots()) {
      const key = `${snap.collection}.${snap.indexName}`;
      if (written.has(key)) continue;
      written.add(key);
      await this.indexes.persist(snap.collection, snap.indexName);
    }
  }

  async abort(txn: Transaction, reason: unknown): Promise<void> {
    // Restore the in-memory index state from the snapshots taken before any
    // applyDelta call. The data-file changes were never written, so nothing
    // to undo there. Cache entries on the collections may be stale; clear
    // every touched record to be safe.
    for (const snap of txn.getIndexSnapshots()) {
      this.indexes.restore(snap.collection, snap.indexName, snap.snap);
    }
    for (const op of txn.getOps()) {
      const c = this.collections.get(op.collection);
      c?.invalidateCache(op.key);
    }
    await this.wal.appendAbort(txn.txnId);
    if (reason instanceof Error) {
      // Re-throwing is the caller's job; we just record.
    }
  }

  // Apply transactional ops to the data files. We group ops by their target
  // file path and merge writes so a per-shard or single-file layout pays the
  // cost of just one rewrite per touched file, not one per record.
  private async applyOps(ops: StagedOp[]): Promise<void> {
    const tasksByPath = new Map<string, ((current: Record<string, unknown> | null) => Record<string, unknown> | null)[]>();
    const singleRecordPaths = new Map<string, unknown | null>(); // for per-record layout, last write wins

    for (const op of ops) {
      const c = this.collections.get(op.collection);
      if (!c) throw new StorageError(`Unknown collection ${op.collection}`, "UNKNOWN_COLLECTION");
      const layout = c.config.layout;
      const path = c.pathFor(op.key);
      const idStr = String(op.key);

      if (layout.kind === "per-record") {
        // Per-record files: the entire file IS the record (or absent on delete).
        singleRecordPaths.set(path, op.op === "DELETE" ? null : op.after);
      } else {
        // single-file or per-shard: file is an object keyed by id.
        const list = tasksByPath.get(path) ?? [];
        list.push((current) => {
          const obj = current ?? {};
          if (op.op === "DELETE") {
            delete obj[idStr];
          } else {
            obj[idStr] = op.after;
          }
          return obj;
        });
        tasksByPath.set(path, list);
      }
    }

    // Apply per-record writes/unlinks.
    for (const [path, value] of singleRecordPaths) {
      if (value === null) {
        await this.fsa.unlinkIfExists(path);
      } else {
        await this.fsa.writeJsonAtomic(path, value);
      }
    }

    // Apply multi-record file rewrites.
    for (const [path, mutators] of tasksByPath) {
      const current = await this.fsa.readJson<Record<string, unknown>>(path);
      let next: Record<string, unknown> | null = current ? { ...current } : {};
      for (const m of mutators) next = m(next);
      if (next && Object.keys(next).length > 0) {
        await this.fsa.writeJsonAtomic(path, next);
      } else {
        await this.fsa.unlinkIfExists(path);
      }
    }
    // Reference root to silence unused-private warnings if future restructure
    // moves it out.
    void this.root;
    void join;
  }
}
