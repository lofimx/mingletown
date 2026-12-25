import type { Item } from "./Items";

/**
 * Magic in the dream realm (Pali::Spells): a spell is a word of the
 * language spoken there, and saying it casts it, whatever its accents,
 * capitals and marks.
 */
export function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** The spells in the bag, oldest first. */
export const spellsIn = (bag: readonly Item[]): Item[] => bag.filter((i) => i.spell);

/** The spell among +known+ that +text+ says, if any. */
export function said(text: string, known: readonly Item[]): Item | undefined {
  const heard = ` ${plain(text)} `;
  return known.find((s) => s.spell && Object.values(s.words).some((w) => heard.includes(` ${plain(w)} `)));
}

/** Something in the way until a spell is cast by it (a map object's spell). */
export interface Obstacle {
  readonly x: number;
  readonly z: number;
  readonly spell: string;
}

/** What to say on coming up against +obstacle+: which spell would clear it, once you know it. */
export function obstacleWords(name: string, spell: Item | undefined, word: string | null): string {
  return spell && word ? `The way is blocked by ${name}. You know the word for this: “${word}!”` : `The way is blocked by ${name}. It needs a magic word you don't know yet.`;
}
