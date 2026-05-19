// Tiny LRU. No external dep; sized by entry count (not bytes) because every
// entry in this codebase is small. Write-through invalidation is the caller's
// responsibility (the Collection calls invalidate before releasing locks).

export class LruCache<V> {
  private map = new Map<string, V>();

  constructor(private capacity: number) {}

  get(key: string): V | undefined {
    if (!this.map.has(key)) return undefined;
    const v = this.map.get(key)!;
    // Touch: move to most-recent position (Map preserves insertion order).
    this.map.delete(key);
    this.map.set(key, v);
    return v;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      // Evict oldest.
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  has(key: string): boolean {
    return this.map.has(key);
  }

  invalidate(key: string): void {
    this.map.delete(key);
  }

  invalidateMatching(predicate: (key: string) => boolean): void {
    for (const k of this.map.keys()) {
      if (predicate(k)) this.map.delete(k);
    }
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

// Single-flight: collapse concurrent fetches of the same key into one
// underlying call. Critical for the 2 req/s polling pattern — without it
// every poll fires a cache-miss disk read in parallel.
export class SingleFlight<V> {
  private inflight = new Map<string, Promise<V>>();

  async run(key: string, fn: () => Promise<V>): Promise<V> {
    const existing = this.inflight.get(key);
    if (existing) return existing;
    const p = fn().finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }
}
