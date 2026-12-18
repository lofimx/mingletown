import type { Vec2 } from "../../framework/grid/types";

const RATE = 12; // per second: closes most of the gap between ~10 Hz position updates
const SNAP = 0.01; // cells: close enough to stop
const JUMP = 3; // cells: further than this, don't animate (portals, reconnects)

/** Eases a displayed position towards where a remote player really is. */
export function glide(shown: Vec2, target: Vec2, dt: number): Vec2 {
  const dx = target.x - shown.x;
  const dz = target.z - shown.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= SNAP || distance > JUMP) return target;
  const t = Math.min(1, dt * RATE);
  return t >= 1 ? target : { x: shown.x + dx * t, z: shown.z + dz * t };
}
