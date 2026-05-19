// MCQ option generation. Two properties matter here:
//
//   1. DETERMINISM. Options must be stable for a given (cardId, dataset).
//      A non-deterministic generator caused two real bugs in this codebase:
//      (a) inline calls re-shuffled on every React render, triggering child
//      reset effects and erasing the user's selection; (b) two players saw
//      different option orders, so "I clicked the second button" was
//      ambiguous in any shared discussion.
//
//   2. BOUNDED. The previous implementation used a `while` loop to find
//      unique distractors and looped forever when the dataset had fewer
//      than 4 unique answers (e.g., the `TypeScript` category in seed
//      data has only 2 cards). This function always terminates.
//
// The seeded shuffle is intentionally simple — a 32-bit LCG. It's not
// cryptographic; it's a deterministic permutation.

export interface QuizCard {
  id: number;
  answer: string;
}

export function generateQuizOptions(
  card: QuizCard,
  pool: ReadonlyArray<QuizCard>,
  desiredOptionCount = 4
): string[] {
  // Collect unique distractors — answers from OTHER cards. Sorting first
  // keeps the candidate list deterministic across clients regardless of
  // pool input order.
  const seen = new Set<string>([card.answer]);
  const distractors: string[] = [];
  for (const c of [...pool].sort((a, b) => a.id - b.id)) {
    if (c.id === card.id) continue;
    if (seen.has(c.answer)) continue;
    seen.add(c.answer);
    distractors.push(c.answer);
  }

  const targetDistractors = Math.max(0, desiredOptionCount - 1);
  const picked = distractors.slice(0, targetDistractors);
  // Fewer than `desiredOptionCount` available? Just return what we have —
  // never loop trying to manufacture distractors that don't exist.
  const all = [card.answer, ...picked];
  return seededShuffle(all, card.id);
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = arr.slice();
  let s = (seed | 0) >>> 0;
  if (s === 0) s = 0x9e3779b9; // avoid zero-seed degenerate path
  for (let i = out.length - 1; i > 0; i--) {
    // 32-bit LCG step (Numerical Recipes constants).
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
