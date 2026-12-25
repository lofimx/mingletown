/**
 * Character error rate of a transcript against the expected text: edit
 * distance over code points, after both are put in one form (NFC,
 * lowercase, no punctuation, single spaces). Callers convert both texts to
 * the same script first (Script.normalise), so a Devanagari transcript is
 * compared as Latin.
 */
export interface Cer {
  errors: number;
  length: number;
  rate: number;
}

export function comparable(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}।॥]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function distance(a: string[], b: string[]): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return previous[b.length];
}

export function cer(expected: string, heard: string): Cer {
  const a = [...comparable(expected)];
  const b = [...comparable(heard)];
  const errors = distance(a, b);
  return { errors, length: a.length, rate: a.length === 0 ? (b.length === 0 ? 0 : 1) : errors / a.length };
}
