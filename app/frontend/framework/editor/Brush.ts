import type { Vec2 as Cell } from "../grid/types";

/**
 * Every cell on the line from a to b, inclusive (Bresenham), so a fast drag
 * paints a continuous stroke instead of skipping cells between pointer samples.
 */
export function cellsBetween(a: Cell, b: Cell): Cell[] {
  const cells: Cell[] = [];
  let { x, z } = a;
  const dx = Math.abs(b.x - a.x);
  const dz = -Math.abs(b.z - a.z);
  const sx = a.x < b.x ? 1 : -1;
  const sz = a.z < b.z ? 1 : -1;
  let err = dx + dz;
  for (;;) {
    cells.push({ x, z });
    if (x === b.x && z === b.z) return cells;
    const e2 = 2 * err;
    if (e2 >= dz) {
      err += dz;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      z += sz;
    }
  }
}
