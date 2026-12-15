import type { Vec2 } from "./types";

export const PICK_RADIUS = 0.6; // cells: how close to a player a click/hover must land

/** The candidate nearest `at` within `radius`, or null. */
export function nearest<T extends { readonly position: Vec2 }>(candidates: Iterable<T>, at: Vec2, radius = PICK_RADIUS): T | null {
  let best: T | null = null;
  let bestDistance = radius;
  for (const c of candidates) {
    const d = Math.hypot(c.position.x - at.x, c.position.z - at.z);
    if (d <= bestDistance) {
      best = c;
      bestDistance = d;
    }
  }
  return best;
}
