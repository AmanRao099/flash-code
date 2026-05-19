// Atomic filesystem primitives. Every replacement is write-temp-then-rename
// with fsync of both the temp file and the parent directory — the parent
// fsync is the step naive implementations skip, which is exactly what loses
// data on power-loss on ext4.

import { promises as fs, constants as fsConstants } from "fs";
import { dirname, join } from "path";
import { randomBytes } from "crypto";

export class FsAdapter {
  private dirFsyncSupported = process.platform !== "win32";

  async ensureDir(path: string): Promise<void> {
    await fs.mkdir(path, { recursive: true });
  }

  async pathExists(path: string): Promise<boolean> {
    try {
      await fs.access(path, fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async readJson<T>(path: string): Promise<T | null> {
    try {
      const raw = await fs.readFile(path, "utf8");
      if (raw.length === 0) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  // Atomic write: tmp → fsync(tmp) → rename → fsync(dir).
  // After this returns, a power-loss cannot leave a partially-written file
  // at `path` — either the old contents survive, or the new contents do.
  async writeJsonAtomic(path: string, value: unknown): Promise<void> {
    const dir = dirname(path);
    await this.ensureDir(dir);
    const tmp = `${path}.${randomBytes(6).toString("hex")}.tmp`;
    const payload = JSON.stringify(value);

    const fh = await fs.open(tmp, "w");
    try {
      await fh.writeFile(payload, "utf8");
      await fh.sync();
    } finally {
      await fh.close();
    }

    await fs.rename(tmp, path);
    await this.fsyncDir(dir);
  }

  // Append-only writes for the WAL. We do NOT fsync per append — the WAL
  // implementation batches and fsyncs at COMMIT to amortize cost across
  // group-committed transactions.
  async appendLine(path: string, line: string): Promise<void> {
    await this.ensureDir(dirname(path));
    await fs.appendFile(path, line + "\n", "utf8");
  }

  async fsyncFile(path: string): Promise<void> {
    const fh = await fs.open(path, "r+");
    try {
      await fh.sync();
    } finally {
      await fh.close();
    }
  }

  async fsyncDir(dir: string): Promise<void> {
    if (!this.dirFsyncSupported) return;
    try {
      const fh = await fs.open(dir, "r");
      try {
        await fh.sync();
      } finally {
        await fh.close();
      }
    } catch {
      // Some filesystems return EINVAL on dir fsync; safe to ignore.
    }
  }

  async unlinkIfExists(path: string): Promise<void> {
    try {
      await fs.unlink(path);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }

  async listFiles(dir: string): Promise<string[]> {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      return entries.filter(e => e.isFile()).map(e => e.name);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  async truncateFile(path: string): Promise<void> {
    await this.ensureDir(dirname(path));
    await fs.writeFile(path, "");
    await this.fsyncDir(dirname(path));
  }

  async readLines(path: string): Promise<string[]> {
    try {
      const raw = await fs.readFile(path, "utf8");
      if (!raw) return [];
      return raw.split("\n").filter(line => line.length > 0);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  join = join;
}
