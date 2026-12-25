/**
 * The blind comparison: the same line from two to four engine/voice pairs,
 * played as A, B, C… in a shuffled order, each rated 1–5. The summary is
 * the mean per language and pair.
 */
export interface Candidate {
  engine: string;
  voice: string;
  feed: string;
}

export interface Rating extends Candidate {
  language: string;
  score: number;
}

export interface SummaryRow extends Candidate {
  language: string;
  count: number;
  mean: number;
}

export const LETTERS = ["A", "B", "C", "D"];

/** Fisher–Yates with an injected random source (tests pass a fixed one). */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function validCandidates(candidates: readonly Candidate[]): string | null {
  if (candidates.length < 2 || candidates.length > LETTERS.length) return `Pick two to ${LETTERS.length} voices.`;
  const keys = new Set(candidates.map((c) => `${c.engine}|${c.voice}|${c.feed}`));
  if (keys.size !== candidates.length) return "Pick each voice once.";
  return null;
}

export function summary(ratings: readonly Rating[]): SummaryRow[] {
  const groups = new Map<string, Rating[]>();
  for (const r of ratings) {
    const key = [r.language, r.engine, r.voice, r.feed].join("|");
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()]
    .map((rs) => ({
      language: rs[0].language,
      engine: rs[0].engine,
      voice: rs[0].voice,
      feed: rs[0].feed,
      count: rs.length,
      mean: Math.round((rs.reduce((sum, r) => sum + r.score, 0) / rs.length) * 100) / 100,
    }))
    .sort((a, b) => a.language.localeCompare(b.language) || b.mean - a.mean || b.count - a.count);
}
