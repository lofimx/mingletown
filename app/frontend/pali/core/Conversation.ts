import type { EraKey } from "./MapData";
import { Script, type LanguageCode } from "./Script";
import { written, type ScriptKey } from "./ScriptChoice";

/** One word or punctuation mark of a line (Pali::Reply's tokens); punctuation has no lemma, gloss or grammar. */
export interface Token {
  readonly text: string;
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

/** Each era's two languages, the first chosen unless the player picks the other (Pali::Era). */
export const ERA_LANGUAGES: Readonly<Record<EraKey, readonly LanguageCode[]>> = { ancient: ["pi", "sa"], modern: ["hi", "pi"] };

export const LANGUAGE_NAMES: Readonly<Record<LanguageCode, string>> = { pi: "Pali", sa: "Sanskrit", hi: "Hindi" };

const LANGUAGES: readonly LanguageCode[] = ["pi", "sa", "hi"];

export function parseToken(json: unknown): Token | null {
  if (typeof json !== "object" || json === null) return null;
  const t = json as Record<string, unknown>;
  if (typeof t.text !== "string") return null;
  const opt = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
  return { text: t.text, lemma: opt(t.lemma), gloss: opt(t.gloss), grammar: opt(t.grammar) };
}

export function parseLine(json: unknown): Line | null {
  if (typeof json !== "object" || json === null) return null;
  const l = json as Record<string, unknown>;
  if (l.speaker !== "learner" && l.speaker !== "npc") return null;
  if (!LANGUAGES.includes(l.language as LanguageCode) || typeof l.text !== "string") return null;
  const tokens = Array.isArray(l.tokens) ? l.tokens.flatMap((t) => parseToken(t) ?? []) : [];
  return {
    id: typeof l.id === "number" ? l.id : null,
    speaker: l.speaker,
    language: l.language as LanguageCode,
    text: l.text,
    tokens,
    gesture: typeof l.gesture === "string" && l.gesture !== "" ? l.gesture : null,
  };
}

export function isWord(text: string): boolean {
  return /\p{L}/u.test(text);
}

const OPENING = /^[“‘«([]$/u;

/**
 * Whether each token has a space before it, as Pali::Reply#text joins them:
 * words are spaced; punctuation sticks to the word before it, except opening
 * quotes and brackets, which stick to the word after.
 */
export function spaced(texts: readonly string[]): boolean[] {
  return texts.map((text, i) => i > 0 && (isWord(text) || OPENING.test(text)) && !OPENING.test(texts[i - 1]));
}

/** Canonical text (Latin for Pali and Sanskrit, Devanagari for Hindi) in +script+, with its BCP 47 tag. */
export function shown(text: string, code: LanguageCode, script: ScriptKey): { text: string; lang: string } {
  if (code !== "hi") return written(text, code, script);
  return script === "latn" ? { text: Script.toLatin(text, code), lang: "hi-Latn" } : { text, lang: "hi-Deva" };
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

export function languageStorageKey(era: EraKey): string {
  return `pali.language.${era}`;
}

/** The stored language if it's one of the era's, else the era's first. */
export function chooseLanguage(stored: string | null, era: EraKey): LanguageCode {
  const languages = ERA_LANGUAGES[era];
  return languages.find((code) => code === stored) ?? languages[0];
}
