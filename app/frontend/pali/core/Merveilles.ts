import all from "./merveilles.json";

/** One of the fifty little creatures to collect (core/merveilles.json, shared with Pali::Merveille). */
export interface Merveille {
  readonly key: string;
  readonly name: string;
  /** What it is, in French with its article ("un petit dragon"), and in English. */
  readonly kind: string;
  readonly en: string;
  /** Whose tales it's from, in English. */
  readonly from: string;
  /** A French sentence about it, and its English. */
  readonly line: string;
  readonly lineEn: string;
}

export const MERVEILLES: readonly Merveille[] = Object.entries(all).map(([key, { line_en: lineEn, ...m }]) => ({ key, ...m, lineEn }));

export const merveille = (key: unknown): Merveille | null => MERVEILLES.find((m) => m.key === key) ?? null;

/** Its model and its picture, under the assets. */
export const modelOf = (m: Merveille): string => `merveilles/${m.key}`;
export const pictureOf = (m: Merveille): string => `merveilles/${m.key}.png`;

/** Those a player has (their keys, as sent), in the order they came. */
export const parseOwned = (json: unknown): Merveille[] => (Array.isArray(json) ? json.flatMap((key) => merveille(key) ?? []) : []);
