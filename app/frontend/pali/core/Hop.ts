import type { Vec2 } from "../../framework/grid/types";

/** A leap from one place to another, each at its own height, over an arc. */
export interface Hop {
  readonly from: Vec2 & { readonly y: number };
  readonly to: Vec2 & { readonly y: number };
}

export const HOP_SECONDS = 0.9;
const OVER = 1; // cells above the higher end

/** Where you are +t+ (0 to 1) of the way. */
export function hopAt({ from, to }: Hop, t: number): Vec2 & { y: number } {
  const k = Math.min(1, Math.max(0, t));
  const over = Math.max(from.y, to.y) + OVER;
  // The parabola through both ends with its top at +over+.
  const a = Math.sqrt(over - from.y), b = Math.sqrt(over - to.y);
  const s = a - (a + b) * k;
  return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, y: over - s * s };
}

/** How long you push at an edge before you hop off it: long enough to turn towards what lies there. */
export const PUSH_SECONDS = 0.35;
const FURTHEST = 8; // cells

/**
 * Where you'd come down, hopping off a high place along +dir+: the first cell
 * on the floor that's free, or null. In a corner, where nothing's free that
 * way, straight along one side will do.
 */
export function landing(from: Vec2, dir: Vec2, free: (cell: Vec2) => boolean, heightAt: (cell: Vec2) => number): Vec2 | null {
  const length = Math.hypot(dir.x, dir.z);
  if (length === 0 || heightAt(from) <= 0) return null;
  for (const way of [dir, { x: 0, z: dir.z }, { x: dir.x, z: 0 }]) {
    const along = Math.hypot(way.x, way.z);
    for (let far = 0.5; along > 0 && far <= FURTHEST; far += 0.25) {
      const cell = { x: Math.round(from.x + (way.x / along) * far), z: Math.round(from.z + (way.z / along) * far) };
      if (heightAt(cell) <= 0 && free(cell)) return cell;
    }
  }
  return null;
}

export const LAND_SECONDS = 1.3;
const FALL = 0.35; // of that time, falling from +DROP+; then a big bounce and a small one
const DROP = 2.4;

/** How high over the cushion you are, +t+ (0 to 1) after coming out over it. */
export function bounce(t: number): number {
  if (t >= 1) return 0;
  if (t < FALL) return DROP * (1 - (t / FALL) ** 2);
  const k = (t - FALL) / (1 - FALL);
  const [start, length, height] = k < 0.6 ? [0, 0.6, 0.6] : [0.6, 0.4, 0.2];
  const s = (k - start) / length;
  return 4 * height * s * (1 - s);
}
