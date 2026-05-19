// Write-Ahead Log. Append-only, line-delimited JSON. Each transaction emits
// BEGIN, one OP per mutation, and COMMIT (or ABORT). Group-commit semantics
// are implicit because of Node's single-threaded event loop — multiple
// concurrent COMMITs naturally coalesce into a small number of fsyncs since
// each transaction's writes serialize through this file.
//
// On boot, replay all COMMITted transactions whose LSN exceeds the manifest's
// lastReplayedLSN. Replay is idempotent — `after` overwrites whatever's on
// disk, so re-applying a successful write changes nothing.

import { join } from "path";
import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import { FsAdapter } from "./FsAdapter";
import { WalOp, WalRecord } from "./types";

export interface Manifest {
  version: number;
  lastReplayedLSN: number;
  schemaHash: string;
}

const MANIFEST_PATH_KEY = "_meta/manifest.json";

export class Wal {
  private nextLsn = 1;
  private currentPath: string;
  private archiveDir: string;
  private manifestPath: string;

  constructor(private root: string, private fsa: FsAdapter) {
    this.currentPath = join(root, "_wal", "current.log");
    this.archiveDir = join(root, "_wal", "archive");
    this.manifestPath = join(root, MANIFEST_PATH_KEY);
  }

  async getManifest(): Promise<Manifest> {
    const existing = await this.fsa.readJson<Manifest>(this.manifestPath);
    if (existing) return existing;
    const fresh: Manifest = { version: 1, lastReplayedLSN: 0, schemaHash: "" };
    await this.fsa.writeJsonAtomic(this.manifestPath, fresh);
    return fresh;
  }

  async setManifest(m: Manifest): Promise<void> {
    await this.fsa.writeJsonAtomic(this.manifestPath, m);
  }

  beginTxn(): { txnId: string; lsn: number } {
    return { txnId: randomUUID(), lsn: this.nextLsn++ };
  }

  // Build the on-disk WAL record set for a transaction WITHOUT fsyncing yet.
  // The caller calls `commit()` to flush and fsync after all OPs are appended.
  async appendBegin(txnId: string, lsn: number): Promise<void> {
    await this.appendRecord({ lsn, txnId, phase: "BEGIN", ts: Date.now() });
  }

  async appendOp(txnId: string, op: WalOp): Promise<void> {
    await this.appendRecord({
      lsn: this.nextLsn++,
      txnId,
      phase: "OP",
      ts: Date.now(),
      payload: op,
    });
  }

  async appendCommit(txnId: string, opsForChecksum: WalOp[]): Promise<void> {
    const checksum = createHash("sha256")
      .update(JSON.stringify(opsForChecksum))
      .digest("hex");
    await this.appendRecord({
      lsn: this.nextLsn++,
      txnId,
      phase: "COMMIT",
      ts: Date.now(),
      checksum,
    });
    await this.fsa.fsyncFile(this.currentPath);
  }

  async appendAbort(txnId: string): Promise<void> {
    await this.appendRecord({
      lsn: this.nextLsn++,
      txnId,
      phase: "ABORT",
      ts: Date.now(),
    });
    // No fsync — aborts don't need durability.
  }

  // Read all WAL records and return the committed ops grouped by txn, in LSN
  // order. Orphaned BEGINs (no matching COMMIT) and any ops belonging to an
  // ABORTed txn are dropped.
  async readCommittedOps(sinceLsn: number): Promise<WalOp[]> {
    const lines = await this.fsa.readLines(this.currentPath);
    const txnOps = new Map<string, WalOp[]>();
    const commits = new Set<string>();
    const aborts = new Set<string>();
    let maxLsn = 0;

    for (const line of lines) {
      let rec: WalRecord;
      try {
        rec = JSON.parse(line);
      } catch {
        // Tail of a partially-written record after a crash. Stop reading;
        // anything beyond a malformed line is suspect.
        break;
      }
      maxLsn = Math.max(maxLsn, rec.lsn);
      if (rec.lsn <= sinceLsn) continue;

      if (rec.phase === "BEGIN") {
        txnOps.set(rec.txnId, []);
      } else if (rec.phase === "OP" && rec.payload) {
        const list = txnOps.get(rec.txnId);
        if (list) list.push(rec.payload);
      } else if (rec.phase === "COMMIT") {
        commits.add(rec.txnId);
      } else if (rec.phase === "ABORT") {
        aborts.add(rec.txnId);
      }
    }

    const result: WalOp[] = [];
    for (const [txnId, ops] of txnOps) {
      if (commits.has(txnId) && !aborts.has(txnId)) {
        result.push(...ops);
      }
    }
    // Seed nextLsn past the highest seen so post-recovery LSNs don't collide.
    this.nextLsn = Math.max(this.nextLsn, maxLsn + 1);
    return result;
  }

  // After successful replay, rotate the current log out so subsequent writes
  // start fresh. The rotated file is kept under archive/ for forensics.
  async rotate(): Promise<void> {
    const hasContent = await this.fsa.pathExists(this.currentPath);
    if (!hasContent) return;
    await this.fsa.ensureDir(this.archiveDir);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const dest = join(this.archiveDir, `${stamp}.log`);
    try {
      await fs.rename(this.currentPath, dest);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
    await this.pruneArchive();
  }

  // Keep the last N archives. Forensics value drops quickly past a few rotations.
  private async pruneArchive(keep = 5): Promise<void> {
    const files = await this.fsa.listFiles(this.archiveDir);
    if (files.length <= keep) return;
    const sorted = files.sort(); // ISO-stamped names sort chronologically
    const toRemove = sorted.slice(0, sorted.length - keep);
    for (const name of toRemove) {
      await this.fsa.unlinkIfExists(join(this.archiveDir, name));
    }
  }

  private async appendRecord(rec: WalRecord): Promise<void> {
    await this.fsa.appendLine(this.currentPath, JSON.stringify(rec));
  }
}
