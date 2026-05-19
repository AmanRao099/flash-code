// In-process mutex keyed by string. Sufficient for single-process Next.js
// deployments which is the target environment. For multi-process, swap
// for proper-lockfile at the same interface (see Section 9 of the design).
//
// The implementation is a chained-promise mutex: each acquirer awaits the
// previous holder's release promise, then installs its own. Releasing pops
// the chain. Reentrancy is not supported — callers must not acquire the
// same key twice from a single async stack.

import { LockTimeoutError } from "./types";

export class LockManager {
  private chains = new Map<string, Promise<void>>();

  async acquire(key: string, timeoutMs = 5000): Promise<() => void> {
    const previous = this.chains.get(key) ?? Promise.resolve();

    let release!: () => void;
    const released = new Promise<void>(resolve => {
      release = () => resolve();
    });

    // Install the new chain link *before* awaiting — guarantees FIFO ordering
    // for concurrent callers and prevents the "wait-then-install" race.
    this.chains.set(key, previous.then(() => released));

    let timer: NodeJS.Timeout | null = null;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new LockTimeoutError(key, timeoutMs)), timeoutMs);
    });

    try {
      await Promise.race([previous, timeout]);
    } catch (err) {
      // On timeout we still own the chain link — release immediately so the
      // queue can drain rather than wedging forever.
      release();
      this.cleanup(key, released);
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }

    return () => {
      release();
      this.cleanup(key, released);
    };
  }

  // Convenience wrapper guaranteeing release on throw — the only safe way
  // to use the mutex from application code.
  async withLock<T>(key: string, fn: () => Promise<T>, timeoutMs = 5000): Promise<T> {
    const release = await this.acquire(key, timeoutMs);
    try {
      return await fn();
    } finally {
      release();
    }
  }

  // Acquire multiple locks in deterministic order to prevent deadlock when
  // a transaction needs to mutate two collections atomically.
  async withLocks<T>(keys: string[], fn: () => Promise<T>, timeoutMs = 5000): Promise<T> {
    const sorted = [...new Set(keys)].sort();
    const releases: Array<() => void> = [];
    try {
      for (const k of sorted) {
        releases.push(await this.acquire(k, timeoutMs));
      }
      return await fn();
    } finally {
      for (const r of releases.reverse()) r();
    }
  }

  private cleanup(key: string, released: Promise<void>): void {
    // Only clear the entry if our link is still the tail — otherwise a new
    // acquirer has already installed itself behind us and we'd corrupt the chain.
    const current = this.chains.get(key);
    if (current === undefined) return;
    current.then(() => {
      if (this.chains.get(key) === current) {
        this.chains.delete(key);
      }
    }).catch(() => { /* swallow — release never rejects */ });
    void released;
  }
}
