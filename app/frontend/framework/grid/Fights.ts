import type { PlayerState } from "./types";
import { weaponName, withArticle } from "./Weapons";

/** Hearts when unhurt (Framework::Health::MAX). */
export const MAX_HEARTS = 5;

/**
 * How many hearts to show over someone (and in your own HUD), or null:
 * hearts only show while hurt, in spaces that allow combat (Steven,
 * 2026-12-19), and come back in full ten seconds after the last hit.
 */
export function heartsShown(p: Pick<PlayerState, "fighting" | "hearts" | "refill_at">, now: number): number | null {
  if (!p.fighting || p.hearts === undefined || p.hearts >= MAX_HEARTS) return null;
  if (p.refill_at === undefined || now >= p.refill_at) return null;
  return p.hearts;
}

/** "3 of 5 hearts". */
export function heartsLabel(hearts: number): string {
  return `${hearts} of ${MAX_HEARTS} hearts`;
}

/** The map channel's `attacked` message. */
export interface Attacked {
  readonly by: string;
  readonly target: string | null;
  readonly hit: boolean;
  readonly hearts?: number;
  /** The weapon kind they swung, or null for bare hands. */
  readonly weapon?: string | null;
}

/**
 * What an attack says to screen readers, or null for nothing: every hit is
 * announced; misses only when they're yours or at you. A knock-out is
 * announced by knockoutWords instead.
 */
export function attackWords(a: Attacked, self: string): string | null {
  const me = (name: string | null) => name !== null && name.toLowerCase() === self.toLowerCase();
  if (a.hit && a.hearts === 0) return null;
  if (me(a.by)) {
    if (a.target === null) return "Nobody's in reach.";
    return a.hit ? `You hit ${a.target}. ${a.target} has ${heartsLabel(a.hearts ?? 0)}.` : `You missed ${a.target}.`;
  }
  const using = a.weapon ? ` with ${withArticle(weaponName(a.weapon))}` : "";
  if (me(a.target)) return a.hit ? `${a.by} hit you${using}. You have ${heartsLabel(a.hearts ?? 0)}.` : `${a.by} swung at you${using} and missed.`;
  return a.hit && a.target ? `${a.by} hit ${a.target}${using}.` : null;
}

/** The map channel's `knocked_out` message, in words. */
export function knockoutWords(k: { username: string; by: string }, self: string): string {
  if (k.username.toLowerCase() === self.toLowerCase()) return `${k.by} knocked you out. You're back at the start with full hearts.`;
  if (k.by.toLowerCase() === self.toLowerCase()) return `You knocked out ${k.username}!`;
  return `${k.by} knocked out ${k.username}.`;
}
