/** A weapon as a world's page lists it (Framework::Weapons.for_page). */
export interface Weapon {
  readonly kind: string;
  readonly name: string;
  /** Added to the chance of a hit (0.15: 15 points). */
  readonly toHit: number;
  /** Extra cells of reach. */
  readonly reach: number;
  /** The world's picture of it: a tile ("dungeon:104") or a model key ("characters/weapon-sword"). */
  readonly art: string;
}

/** The page's weapons; anything malformed is left out. */
export function parseWeapons(json: unknown): Weapon[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((w) => {
    if (typeof w !== "object" || w === null) return [];
    const { kind, name, to_hit, reach, art } = w as Record<string, unknown>;
    if (typeof kind !== "string" || typeof name !== "string" || typeof to_hit !== "number" || typeof reach !== "number" || typeof art !== "string") return [];
    return [{ kind, name, toHit: to_hit, reach, art }];
  });
}

/** A stat, short for the eye ("+15%") and in words for screen readers. */
export interface StatWords {
  readonly short: string;
  readonly long: string;
}

export function toHitWords(toHit: number): StatWords | null {
  if (toHit <= 0) return null;
  const percent = Math.round(toHit * 100);
  return { short: `+${percent}%`, long: `${percent}% likelier to hit` };
}

const FRACTIONS: Readonly<Record<number, [string, string]>> = {
  0.25: ["¼", "a quarter of a cell"], 0.5: ["½", "half a cell"], 0.75: ["¾", "three quarters of a cell"],
};

export function reachWords(reach: number): StatWords | null {
  if (reach <= 0) return null;
  const fraction = FRACTIONS[reach];
  if (fraction) return { short: `+${fraction[0]}`, long: `reaches ${fraction[1]} further` };
  return { short: `+${reach}`, long: `reaches ${reach} ${reach === 1 ? "cell" : "cells"} further` };
}

/** A weapon kind in words ("battle_axe": "battle axe"); the kinds are the names. */
export function weaponName(kind: string): string {
  return kind.replaceAll("_", " ");
}

/** "a sword", "an axe". */
export function withArticle(name: string): string {
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}
