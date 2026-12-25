import { isLanguage, type LanguageCode } from "./Languages";

/** A word the learner has met (Pali::Vocab, from the channel's `words`). */
export interface KnownWord {
  /** Its dictionary form, as the NPC gave it (Latin for Pali and Sanskrit, Devanagari for Hindi). */
  readonly lemma: string;
  /** A Japanese word's kana, where it's known. */
  readonly reading: string | null;
  readonly gloss: string;
  /** Who they first met it from, in Latin letters, if known. */
  readonly from: string | null;
  /** Used, or seen often enough (Pali::Vocab::KNOWN_AFTER). */
  readonly known: boolean;
}

export interface LanguageWords {
  readonly code: LanguageCode;
  readonly level: number;
  readonly words: readonly KnownWord[];
}

export function parseWords(msg: unknown): LanguageWords[] {
  const languages = (msg as { languages?: unknown } | null)?.languages;
  if (!Array.isArray(languages)) return [];
  return languages.flatMap((l) => {
    if (typeof l !== "object" || l === null) return [];
    const { code, level, words } = l as Record<string, unknown>;
    if (!isLanguage(code)) return [];
    const list = Array.isArray(words) ? words.flatMap((w) => {
      const { lemma, reading, gloss, from, known } = (w ?? {}) as Record<string, unknown>;
      return typeof lemma === "string" ? [{ lemma, reading: typeof reading === "string" ? reading : null, gloss: typeof gloss === "string" ? gloss : "", from: typeof from === "string" ? from : null, known: known === true }] : [];
    }) : [];
    return [{ code, level: Number.isInteger(level) ? (level as number) : 1, words: list }];
  });
}

/** "12 words, 5 known" (or "No words yet"). */
export function wordCount(words: readonly KnownWord[]): string {
  if (words.length === 0) return "No words yet";
  const known = words.filter((w) => w.known).length;
  return `${words.length} ${words.length === 1 ? "word" : "words"}, ${known} known`;
}
