import type { Vec2 } from "./types";

/** Cells an arrow flies when nobody's in reach (about the bow's reach). */
export const RANGE = 4;
/** How long an arrow stays where it landed, fading. */
export const STUCK_MS = 500;
const SPEED = 14; // cells a second
const MIN_MS = 120;
const SET_OFF = 0.35; // cells out from the shooter
const ARC = 0.25; // cells of lift at the top of the flight
const MISS_ASIDE = 0.6; // cells beside the target
const MISS_PAST = 0.5; // cells past it

/** Weapons that shoot (arrows, darts, shot) instead of swinging (Framework::Weapons' kinds). */
const SHOOTERS: ReadonlySet<string> = new Set([
  "bow", "foam_dart", "shotgun", "double_shotgun", "chaingun", "rocket_launcher", "plasma_rifle", "energy_cannon",
]);

export function shoots(weapon: string | null | undefined): boolean {
  return SHOOTERS.has(weapon ?? "");
}

/** An arrow's flight: where from, where it lands, and how long it flies. */
export interface Flight {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly ms: number;
}

/**
 * An arrow from +from+ at +target+: a hit lands on them; a miss beside and a
 * little past them; with no target, it flies RANGE cells the way the
 * shooter faces (+facing+: x grows with sin, z with cos).
 */
export function flight(from: Vec2, facing: number, target: Vec2 | null, hit: boolean): Flight {
  let dir = { x: Math.sin(facing), z: Math.cos(facing) };
  let to = { x: from.x + dir.x * RANGE, z: from.z + dir.z * RANGE };
  if (target) {
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len > 0) dir = { x: dx / len, z: dz / len };
    to = hit
      ? { x: target.x, z: target.z }
      : { x: target.x + dir.x * MISS_PAST - dir.z * MISS_ASIDE, z: target.z + dir.z * MISS_PAST + dir.x * MISS_ASIDE };
  }
  const start = { x: from.x + dir.x * SET_OFF, z: from.z + dir.z * SET_OFF };
  const ms = Math.max(MIN_MS, (Math.hypot(to.x - start.x, to.z - start.z) / SPEED) * 1000);
  return { from: start, to, ms };
}

/** Where to draw an arrow: cell position, heading (as facing counts it), lift in cells and opacity. */
export interface ArrowShown {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly lift: number;
  readonly alpha: number;
}

/**
 * An arrow +elapsed+ ms after it was shot, or null once it's gone: flying
 * in a shallow arc, then stuck where it landed while it fades. With reduced
 * motion it doesn't fly; it shows where it landed, then fades.
 */
export function arrowAt(f: Flight, elapsed: number, still: boolean): ArrowShown | null {
  const total = f.ms + STUCK_MS;
  if (elapsed < 0 || elapsed >= total) return null;
  const heading = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z);
  const landed = { x: f.to.x, z: f.to.z, heading, lift: 0 };
  if (still) return { ...landed, alpha: 1 };
  if (elapsed >= f.ms) return { ...landed, alpha: 1 - (elapsed - f.ms) / STUCK_MS };
  const t = elapsed / f.ms;
  return {
    x: f.from.x + (f.to.x - f.from.x) * t,
    z: f.from.z + (f.to.z - f.from.z) * t,
    heading,
    lift: ARC * Math.sin(Math.PI * t),
    alpha: 1,
  };
}
