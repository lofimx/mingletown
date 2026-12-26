import { parseToken, type Token } from "../core/Conversation";
import { isLanguage, type LanguageCode } from "../core/Languages";
import { langOf, type Writing } from "../core/Writing";
import type { WordGloss } from "./WordGloss";

/** A sign's text in order, words and what's between them, in +code+ (Pali::Signs). */
export interface SignWords {
  readonly code: LanguageCode;
  readonly words: readonly Token[];
}

/** The words of the signs that have them, by cell ("x,z"), from the map's usables. */
export function signWords(usables: unknown): ReadonlyMap<string, SignWords> {
  const signs = new Map<string, SignWords>();
  for (const usable of Array.isArray(usables) ? usables : []) {
    const { kind, x, z, lang, words } = (usable ?? {}) as Record<string, unknown>;
    if (kind !== "sign" || !isLanguage(lang) || !Array.isArray(words)) continue;
    signs.set(`${x},${z}`, { code: lang, words: words.flatMap((w) => parseToken(w) ?? []) });
  }
  return signs;
}

/** Writes a sign's words into its text, each to look up, and puts their gloss after it. */
export function drawSign(into: HTMLElement, sign: SignWords, gloss: WordGloss, writing: Writing): void {
  into.lang = langOf(sign.code, writing);
  into.classList.add("pl-sign__words");
  into.replaceChildren(...sign.words.map((word) => (word.gloss ? gloss.button(word, sign.code) : document.createTextNode(word.text))));
  into.after(gloss.element);
}
