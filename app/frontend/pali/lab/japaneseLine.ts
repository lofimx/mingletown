import { isKana } from "../core/Japanese";
import type { KanaToken } from "../core/KanaPhonemes";

/**
 * A Japanese line typed in the lab, as words with readings (NPCs' come with
 * them): words apart by spaces, a kanji word followed by its reading in
 * brackets (学校[がっこう]); は, へ and を by themselves are particles.
 */
export function japaneseLine(typed: string): KanaToken[] {
  return [...typed.matchAll(/([^\s[\]。、？！「」]+)(?:\[([^\]]*)\])?|[。、？！「」]/gu)].map(([mark, text, reading]) => {
    if (text === undefined) return { text: mark, reading: null, grammar: null };
    return { text, reading: reading ?? (isKana(text) ? text : null), grammar: ["は", "へ", "を"].includes(text) ? "particle" : null };
  });
}
