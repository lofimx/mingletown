// What ground tiles are made of (pure). A tile is a 1 × 1 cell whose top is
// y = 0, and it must meet its neighbours without a seam: no bevel round its
// edge, no strip along one side, and any pattern (bricks, planks) carrying
// on across the edge. Loose details go in its scatter.
import { block, turnY, type Ground, type Part, type Vec3 } from "../geometry.ts";
import type { Colour } from "../palette.ts";

/**
 * The flat slab under a tile, its top at +top+, right up to the cell's
 * edges. Its sides are set back a little, and stop just under it: on the
 * edge, or touching the top, they would show through as a dotted line between two tiles.
 */
export function slab(colour: Colour, top = 0): Part {
  const half = 0.5, back = 0.48, bottom = -0.08, under = top - 0.01;
  const [a, b, c, d]: Vec3[] = [[-half, top, -half], [-half, top, half], [half, top, half], [half, top, -half]];
  const front: Vec3[] = [[-half, bottom, back], [half, bottom, back], [half, under, back], [-half, bottom, back], [half, under, back], [-half, under, back]];
  const sides = [0, 1, 2, 3].flatMap((quarter) => turnY({ corners: front, colour, shade: [0, 1] }, (quarter * Math.PI) / 2).corners);
  return { ...block(1, 0.08 + top, 1, colour), corners: [a, b, c, a, c, d, ...sides] };
}

/** A part that carries on into the next cell: without the faces that lie on the cell's edge, for the same reason. */
export function through(part: Part): Part {
  const corners: Vec3[] = [];
  for (let i = 0; i < part.corners.length; i += 3) {
    const face = part.corners.slice(i, i + 3);
    const onEdge = ([0, 2] as const).some((axis) => [0.5, -0.5].some((side) => face.every((v) => Math.abs(v[axis] - side) < 1e-6)));
    if (!onEdge) corners.push(...face);
  }
  return { ...part, corners };
}

/** Plain ground of one colour, with loose details on it (each within half a cell of the middle, whichever way they're turned). */
export const plain = (colour: Colour, ...scatter: Part[]): Ground => ({ body: [slab(colour)], scatter });

/** Pebbles at [x, z], in turn of each colour. */
export const pebbles = (at: readonly (readonly [number, number])[], colours: readonly Colour[]): Part[] =>
  at.map(([x, z], i) => block(0.05, 0.02, 0.04, colours[i % colours.length], x, -0.008, z, 0.008));
