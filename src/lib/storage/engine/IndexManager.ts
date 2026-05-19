// Secondary index store. Each index lives in a single JSON file under
// `_indexes/<collection>.<index-name>.json`. Both unique and non-unique
// indexes use the same payload shape — a map from string-coerced key to
// one or many primary-key values — so we don't fork the read path.
//
// All mutations happen inside a transaction. The Collection records the
// before/after of each base record and the IndexManager derives the index
// deltas, so on rollback we can restore the prior index state with another
// txn op (handled by TransactionManager).

import { join } from "path";
import { FsAdapter } from "./FsAdapter";
import { IndexDef, RecordKey, UniqueConstraintError } from "./types";

export type IndexPayload =
  | { kind: "unique"; entries: Record<string, RecordKey> }
  | { kind: "multi"; entries: Record<string, RecordKey[]> };

export class IndexManager {
  private cache = new Map<string, IndexPayload>();

  constructor(private root: string, private fsa: FsAdapter) {}

  filePath(collection: string, indexName: string): string {
    return join(this.root, "_indexes", `${collection}.${indexName}.json`);
  }

  private async load(collection: string, indexName: string, unique: boolean): Promise<IndexPayload> {
    const cacheKey = `${collection}.${indexName}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    const path = this.filePath(collection, indexName);
    const raw = await this.fsa.readJson<IndexPayload>(path);
    const payload: IndexPayload = raw ?? (unique
      ? { kind: "unique", entries: {} }
      : { kind: "multi", entries: {} });
    this.cache.set(cacheKey, payload);
    return payload;
  }

  async persist(collection: string, indexName: string): Promise<void> {
    const cacheKey = `${collection}.${indexName}`;
    const payload = this.cache.get(cacheKey);
    if (!payload) return;
    await this.fsa.writeJsonAtomic(this.filePath(collection, indexName), payload);
  }

  // Apply the delta from removing `before` and inserting `after`. Either may
  // be null. Throws UniqueConstraintError before mutating if a unique index
  // would be violated by the insert — keeps the rollback path simple.
  async applyDelta<T>(
    collection: string,
    def: IndexDef<T>,
    before: T | null,
    after: T | null,
    primaryKey: RecordKey
  ): Promise<void> {
    const payload = await this.load(collection, def.name, !!def.unique);

    const beforeKeys = before ? toArray(def.extract(before)) : [];
    const afterKeys = after ? toArray(def.extract(after)) : [];

    if (payload.kind === "unique") {
      // Pre-flight: every afterKey that's new must not collide.
      for (const k of afterKeys) {
        if (beforeKeys.includes(k)) continue;
        const existing = payload.entries[k];
        if (existing !== undefined && existing !== primaryKey) {
          throw new UniqueConstraintError(collection, def.name, k);
        }
      }
      for (const k of beforeKeys) {
        if (payload.entries[k] === primaryKey) delete payload.entries[k];
      }
      for (const k of afterKeys) {
        payload.entries[k] = primaryKey;
      }
    } else {
      for (const k of beforeKeys) {
        const list = payload.entries[k];
        if (!list) continue;
        const idx = list.indexOf(primaryKey);
        if (idx >= 0) list.splice(idx, 1);
        if (list.length === 0) delete payload.entries[k];
      }
      for (const k of afterKeys) {
        const list = payload.entries[k] ?? (payload.entries[k] = []);
        if (!list.includes(primaryKey)) list.push(primaryKey);
      }
    }
  }

  async lookupUnique(collection: string, indexName: string, key: string): Promise<RecordKey | null> {
    const payload = await this.load(collection, indexName, true);
    if (payload.kind !== "unique") return null;
    return payload.entries[key] ?? null;
  }

  async lookupMulti(collection: string, indexName: string, key: string): Promise<RecordKey[]> {
    const payload = await this.load(collection, indexName, false);
    if (payload.kind !== "multi") return [];
    return [...(payload.entries[key] ?? [])];
  }

  async listAllKeys(collection: string, indexName: string): Promise<string[]> {
    // Lazy-load with either kind — we just need keys.
    const payload = await this.load(collection, indexName, false).catch(() => null)
      ?? await this.load(collection, indexName, true);
    return Object.keys(payload.entries);
  }

  // Snapshot/restore for rollback support. The TransactionManager calls
  // these around the txn so a thrown exception during write phase can
  // restore the previous in-memory index state cleanly.
  snapshot(collection: string, indexName: string): IndexPayload | null {
    const key = `${collection}.${indexName}`;
    const payload = this.cache.get(key);
    return payload ? clone(payload) : null;
  }

  restore(collection: string, indexName: string, snap: IndexPayload | null): void {
    const key = `${collection}.${indexName}`;
    if (snap) this.cache.set(key, clone(snap));
    else this.cache.delete(key);
  }
}

function toArray(v: string | string[] | null): string[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}
