import type { Vec2 } from "./types";
import type { Walkability } from "./Walkability";

export const WALK_SPEED = 3; // cells per second

/**
 * Moves pos along dir for dt seconds, sliding along walls: if the full move is
 * blocked, the x-only and z-only components are tried in turn.
 */
export function step(pos: Vec2, dir: Vec2, dt: number, walk: Walkability, speed = WALK_SPEED): Vec2 {
  const len = Math.hypot(dir.x, dir.z);
  if (len === 0 || dt <= 0) return pos;

  const dx = (dir.x / len) * speed * dt;
  const dz = (dir.z / len) * speed * dt;
  const candidates: Vec2[] = [
    { x: pos.x + dx, z: pos.z + dz },
    { x: pos.x + dx, z: pos.z },
    { x: pos.x, z: pos.z + dz },
  ];
  return candidates.find((c) => (c.x !== pos.x || c.z !== pos.z) && walk.canOccupy(c.x, c.z)) ?? pos;
}

/** Yaw (radians about +y) that makes a model facing +z look along dir. */
export function facingFor(dir: Vec2): number {
  return Math.atan2(dir.x, dir.z);
}

/** Direction from pos to target, or null once within arriveWithin of it. */
export function towards(pos: Vec2, target: Vec2, arriveWithin = 0.05): Vec2 | null {
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  return Math.hypot(dx, dz) <= arriveWithin ? null : { x: dx, z: dz };
}

/** Shortest signed angle from a to b, in (-PI, PI]. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}
