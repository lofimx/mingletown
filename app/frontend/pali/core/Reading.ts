import { isLanguage, type LanguageCode } from "./Languages";

/** A picture to choose, by its word; its name is in English. */
export interface Choice {
  readonly key: string;
  readonly name: string;
  /** Its still, under the assets URL. */
  readonly picture: string;
}

/** A card somebody holds up to be read (Pali::Reading). */
export interface Card {
  readonly quest: string;
  readonly step: string;
  readonly text: string;
  readonly language: LanguageCode;
  readonly progress: readonly [done: number, of: number];
  readonly choices: readonly Choice[];
}

export type Cards = Readonly<Record<string, Card>>;

/** Tries at reading a card before you go on anyway: nobody gets stuck. */
export const TRIES = 3;

function parseCard(json: unknown): Card | null {
  if (typeof json !== "object" || json === null) return null;
  const c = json as Record<string, unknown>;
  if (typeof c.quest !== "string" || typeof c.step !== "string" || typeof c.text !== "string" || typeof c.language !== "string" || !isLanguage(c.language) || !Array.isArray(c.choices)) return null;
  const choices = (c.choices as Partial<Choice>[]).filter((o): o is Choice => typeof o?.key === "string" && typeof o.name === "string" && typeof o.picture === "string");
  const [done, of] = Array.isArray(c.progress) ? c.progress.map(Number) : [0, 0];
  return { quest: c.quest, step: c.step, text: c.text, language: c.language, progress: [done || 0, of || 0], choices };
}

/** The cards held up on this map, by who holds them. */
export function parseCards(json: unknown): Cards {
  if (typeof json !== "object" || json === null) return {};
  return Object.fromEntries(Object.entries(json).flatMap(([npc, card]) => parseCard(card) ? [[npc, parseCard(card)!]] : []));
}

/** Reading one card: tried so many times, and whether its picture is to be chosen now. */
export interface Attempt {
  readonly tries: number;
  readonly choosing: boolean;
}

export const FRESH: Attempt = { tries: 0, choosing: false };

/** After another try, which was +read+ well enough or not. */
export function tried({ tries }: Attempt, read: boolean): Attempt {
  return { tries: tries + 1, choosing: read || tries + 1 >= TRIES };
}

/** What's said of a try. */
export function triedWords(attempt: Attempt, read: boolean): string {
  if (read) return "Well read! Now choose its picture.";
  return attempt.choosing ? "Good try! Now choose its picture." : "Nearly! Listen, then read it again.";
}

export const sameCard = (a: Card | null, b: Card | null): boolean => a?.quest === b?.quest && a?.step === b?.step;
