import type { EraKey, RegionKey } from "./MapData";
import { isLanguage, type LanguageCode } from "./Languages";

/** One word or punctuation mark of a line (Pali::Reply's tokens); punctuation has no lemma, gloss or grammar, and only Japanese words have a reading. */
export interface Token {
  readonly text: string;
  readonly reading: string | null;
  readonly lemma: string | null;
  readonly gloss: string | null;
  readonly grammar: string | null;
}

/** A line of a conversation (Pali::Utterance#as_wire). id is null for a line still streaming in. */
export interface Line {
  readonly id: number | null;
  readonly speaker: "learner" | "npc";
  readonly language: LanguageCode;
  readonly text: string;
  readonly tokens: readonly Token[];
  readonly gesture: string | null;
}

export function parseToken(json: unknown): Token | null {
  if (typeof json !== "object" || json === null) return null;
  const t = json as Record<string, unknown>;
  if (typeof t.text !== "string") return null;
  const opt = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
  return { text: t.text, reading: opt(t.reading), lemma: opt(t.lemma), gloss: opt(t.gloss), grammar: opt(t.grammar) };
}

export function parseLine(json: unknown): Line | null {
  if (typeof json !== "object" || json === null) return null;
  const l = json as Record<string, unknown>;
  if (l.speaker !== "learner" && l.speaker !== "npc") return null;
  if (!isLanguage(l.language) || typeof l.text !== "string") return null;
  const tokens = Array.isArray(l.tokens) ? l.tokens.flatMap((t) => parseToken(t) ?? []) : [];
  return {
    id: typeof l.id === "number" ? l.id : null,
    speaker: l.speaker,
    language: l.language,
    text: l.text,
    tokens,
    gesture: typeof l.gesture === "string" && l.gesture !== "" ? l.gesture : null,
  };
}

/** The clips NPCs can gesture with (script/pali/models/clips.ts, and Kenney's emotes). */
export type GestureClip = "point" | "bow" | "give" | "beckon" | "emote-yes" | "emote-no";

const GESTURES: readonly [RegExp, GestureClip][] = [
  [/\bshak(e|es|ing) (his |her |their )?head/i, "emote-no"],
  [/\bnod/i, "emote-yes"],
  [/\bbow(s|ing|ed)?\b|\bpalms\b|añjali/i, "bow"],
  [/\bbeckon|\bwaves? (you|them) (over|closer)|\bmotions? (you|them) (over|closer)/i, "beckon"],
  [/\bhold(s|ing)? out\b|\bhands? (you|them|over|out)\b|\bgive|\boffer/i, "give"],
  [/\bpoint|\bgestur(e|es|ing) (to|toward|towards|at)\b|\bindicat/i, "point"],
];

/** The clip a stage direction ("points at the well") describes, or null: then it's only words. */
export function gestureClip(direction: string | null): GestureClip | null {
  if (!direction) return null;
  return GESTURES.find(([pattern]) => pattern.test(direction))?.[1] ?? null;
}

/** Where the language last spoken is remembered: per era in India, per country elsewhere. */
export function languageStorageKey(era: EraKey, region: RegionKey): string {
  return `pali.language.${region === "india" ? era : region}`;
}

/** The stored language if it's one of those spoken here (Pali::Region), else the first. */
export function chooseLanguage(stored: string | null, spoken: readonly LanguageCode[]): LanguageCode {
  return spoken.find((code) => code === stored) ?? spoken[0];
}
