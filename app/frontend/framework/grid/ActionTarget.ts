import type { Vec2 } from "./types";

/** Something on a map you can use with the action button (from the server's `usables`). */
export interface Usable {
  readonly x: number;
  readonly z: number;
  readonly kind: string;
}

const cell = (pos: Vec2): Vec2 => ({ x: Math.round(pos.x), z: Math.round(pos.z) });
const steps = (a: Vec2, b: Vec2): number => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** The neighbouring cell you face (facing in radians, as Movement.facingFor makes it). */
export function facedCell(position: Vec2, facing: number): Vec2 {
  const here = cell(position);
  return { x: here.x + Math.round(Math.sin(facing)), z: here.z + Math.round(Math.cos(facing)) };
}

/** People at counters (shopkeepers, receptionists), so they reach this far in a straight line. */
const COUNTERED: ReadonlySet<string> = new Set(["shop", "npc"]);
const ACROSS = 2;

/**
 * Whether you can use the thing at +target+ from +position+: it's on your
 * cell or one of the four next to it, or it's someone at a counter (a shop
 * or npc) two cells away in a straight line. The server checks the same rule
 * (Framework::Reach).
 */
export function inReach(position: Vec2, target: Vec2 & { readonly kind?: string }): boolean {
  const here = cell(position);
  const n = steps(here, target);
  if (n <= 1) return true;
  const straight = here.x === target.x || here.z === target.z;
  return COUNTERED.has(target.kind ?? "") && straight && n <= ACROSS;
}

/**
 * What the action button uses: the thing you face, else the thing on your
 * cell, else the nearest thing on the four cells next to you.
 */
export function pickUsable<U extends Usable>(position: Vec2, facing: number, usables: readonly U[]): U | null {
  const faced = facedCell(position, facing);
  const reachable = usables.filter((u) => inReach(position, u));
  const at = (target: Vec2) => reachable.find((u) => u.x === target.x && u.z === target.z);
  const dist = (u: Usable) => Math.hypot(u.x - position.x, u.z - position.z);
  return at(faced) ?? at(cell(position)) ?? [...reachable].sort((a, b) => dist(a) - dist(b))[0] ?? null;
}
