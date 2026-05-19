// Auto-increment sequences (FlashCard.id, primarily). Persisted as a single
// JSON file rewritten atomically. Sequence allocation must happen under a
// lock — the engine grabs `_seq:<name>` before calling next().

import { join } from "path";
import { FsAdapter } from "./FsAdapter";

interface SequencesFile {
  values: Record<string, number>;
}

export class Sequences {
  private cache: SequencesFile | null = null;
  private path: string;

  constructor(private root: string, private fsa: FsAdapter) {
    this.path = join(this.root, "_meta", "sequences.json");
  }

  private async load(): Promise<SequencesFile> {
    if (this.cache) return this.cache;
    const raw = await this.fsa.readJson<SequencesFile>(this.path);
    this.cache = raw ?? { values: {} };
    return this.cache;
  }

  async next(name: string): Promise<number> {
    const file = await this.load();
    const current = file.values[name] ?? 0;
    const next = current + 1;
    file.values[name] = next;
    await this.fsa.writeJsonAtomic(this.path, file);
    return next;
  }

  async peek(name: string): Promise<number> {
    const file = await this.load();
    return file.values[name] ?? 0;
  }

  async setIfGreater(name: string, value: number): Promise<void> {
    const file = await this.load();
    const current = file.values[name] ?? 0;
    if (value > current) {
      file.values[name] = value;
      await this.fsa.writeJsonAtomic(this.path, file);
    }
  }
}
