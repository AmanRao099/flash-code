// Collection<T> is the per-entity wrapper over the engine. It owns the
// on-disk layout decision, hot-record cache, and index hooks, but it
// delegates every mutation to the engine's TransactionManager so we never
// touch disk outside a WAL-guarded transaction.

import { join } from "path";
import { FsAdapter } from "./FsAdapter";
import { IndexManager } from "./IndexManager";
import { LruCache } from "./CacheManager";
import {
  CollectionConfig,
  Layout,
  NotFoundError,
  RecordKey,
} from "./types";

// Lightweight transaction handle passed into Collection methods. Only the
// TransactionManager implements it. Exposed here as a structural type so we
// can avoid a circular dep on TransactionManager.
export interface TxnHandle {
  put(collection: string, key: RecordKey, before: unknown, after: unknown): void;
  delete(collection: string, key: RecordKey, before: unknown): void;
  registerIndexSnapshot(collection: string, indexName: string): void;
}

export class Collection<T extends Record<string, unknown>> {
  private cache: LruCache<T>;

  constructor(
    public readonly config: CollectionConfig<T>,
    private root: string,
    private fsa: FsAdapter,
    private indexes: IndexManager,
    cacheCapacity = 5000
  ) {
    this.cache = new LruCache<T>(cacheCapacity);
  }

  // -------- READ PATH --------

  async get(id: RecordKey): Promise<T | null> {
    const cacheKey = this.cacheKey(id);
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) return cached;

    const value = await this.readFromDisk(id);
    if (value) this.cache.set(cacheKey, value);
    return value;
  }

  async listAll(): Promise<T[]> {
    switch (this.config.layout.kind) {
      case "single-file": {
        const path = join(this.root, this.config.layout.file);
        const data = await this.fsa.readJson<Record<string, T>>(path);
        return data ? Object.values(data) : [];
      }
      case "per-record": {
        const dir = join(this.root, this.config.layout.dir);
        const files = await this.fsa.listFiles(dir);
        const out: T[] = [];
        for (const name of files) {
          if (!name.endsWith(".json")) continue;
          const rec = await this.fsa.readJson<T>(join(dir, name));
          if (rec) out.push(rec);
        }
        return out;
      }
      case "per-shard": {
        const dir = join(this.root, this.config.layout.dir);
        const files = await this.fsa.listFiles(dir);
        const out: T[] = [];
        for (const name of files) {
          if (!name.endsWith(".json")) continue;
          const shard = await this.fsa.readJson<Record<string, T>>(join(dir, name));
          if (shard) out.push(...Object.values(shard));
        }
        return out;
      }
    }
  }

  async findByIndex(indexName: string, key: string): Promise<T[]> {
    const ids = await this.indexes.lookupMulti(this.config.name, indexName, key);
    const out: T[] = [];
    for (const id of ids) {
      const rec = await this.get(id);
      if (rec) out.push(rec);
    }
    return out;
  }

  async findOneByUniqueIndex(indexName: string, key: string): Promise<T | null> {
    const id = await this.indexes.lookupUnique(this.config.name, indexName, key);
    if (id === null) return null;
    return this.get(id);
  }

  // -------- WRITE PATH (transactional) --------

  // Stage an insert. The actual disk + WAL write happens at txn.commit().
  // We do, however, check unique constraints up-front and update the
  // in-memory index immediately so subsequent operations in the same txn
  // see a consistent view.
  async insert(txn: TxnHandle, record: T): Promise<T> {
    const key = this.config.primaryKey(record);
    const existing = await this.get(key);
    if (existing) {
      throw new Error(`Insert conflict on ${this.config.name}/${String(key)}`);
    }
    await this.applyIndexes(txn, null, record, key);
    txn.put(this.config.name, key, null, record);
    this.cache.set(this.cacheKey(key), record);
    return record;
  }

  async update(txn: TxnHandle, key: RecordKey, patch: Partial<T>): Promise<T> {
    const before = await this.get(key);
    if (!before) throw new NotFoundError(this.config.name, key);
    const after = { ...before, ...patch } as T;
    await this.applyIndexes(txn, before, after, key);
    txn.put(this.config.name, key, before, after);
    this.cache.set(this.cacheKey(key), after);
    return after;
  }

  async upsert(txn: TxnHandle, record: T): Promise<T> {
    const key = this.config.primaryKey(record);
    const before = await this.get(key);
    await this.applyIndexes(txn, before, record, key);
    txn.put(this.config.name, key, before, record);
    this.cache.set(this.cacheKey(key), record);
    return record;
  }

  async delete(txn: TxnHandle, key: RecordKey): Promise<T | null> {
    const before = await this.get(key);
    if (!before) return null;
    await this.applyIndexes(txn, before, null, key);
    txn.delete(this.config.name, key, before);
    this.cache.invalidate(this.cacheKey(key));
    return before;
  }

  // Drop a cached entry without touching disk. Used after rollback so the
  // next read repopulates from canonical disk state.
  invalidateCache(key: RecordKey): void {
    this.cache.invalidate(this.cacheKey(key));
  }

  invalidateAllCache(): void {
    this.cache.clear();
  }

  // -------- INTERNAL --------

  // Compute the on-disk file path for a given record key. For per-shard
  // layouts the shard function decides which file the record lives in.
  pathFor(key: RecordKey): string {
    return this.pathForLayout(this.config.layout, key);
  }

  private pathForLayout(layout: Layout, key: RecordKey): string {
    switch (layout.kind) {
      case "single-file":
        return join(this.root, layout.file);
      case "per-record":
        return join(this.root, layout.dir, `${sanitize(key)}.json`);
      case "per-shard":
        return join(this.root, layout.dir, `${sanitize(layout.shardOf(key))}.json`);
    }
  }

  private async readFromDisk(id: RecordKey): Promise<T | null> {
    switch (this.config.layout.kind) {
      case "single-file": {
        const data = await this.fsa.readJson<Record<string, T>>(this.pathFor(id));
        return (data?.[String(id)] as T) ?? null;
      }
      case "per-record":
        return this.fsa.readJson<T>(this.pathFor(id));
      case "per-shard": {
        const shard = await this.fsa.readJson<Record<string, T>>(this.pathFor(id));
        return (shard?.[String(id)] as T) ?? null;
      }
    }
  }

  private async applyIndexes(
    txn: TxnHandle,
    before: T | null,
    after: T | null,
    key: RecordKey
  ): Promise<void> {
    if (!this.config.indexes) return;
    for (const def of this.config.indexes) {
      txn.registerIndexSnapshot(this.config.name, def.name);
      await this.indexes.applyDelta(this.config.name, def, before, after, key);
    }
  }

  private cacheKey(id: RecordKey): string {
    return String(id);
  }
}

function sanitize(s: RecordKey): string {
  // Allow only characters safe for cross-platform filenames. Anything else
  // is replaced — this is a defense-in-depth guard; primary keys must
  // already be UUIDs or numbers in this codebase.
  return String(s).replace(/[^A-Za-z0-9._-]/g, "_");
}
