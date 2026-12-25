/**
 * How a ground tile's loose details (tufts, pebbles, drifts: its model's
 * "scatter" node) lie on one cell: turned any way round, and left out of a
 * few cells, so they don't repeat in a grid. Always the same for a cell.
 */
export interface Lie {
  readonly shown: boolean;
  /** Radians round the cell's middle. */
  readonly turn: number;
}

const BARE = 0.2; // of the cells

export function scatterAt(x: number, z: number): Lie {
  return { shown: chance(x, z, 1) >= BARE, turn: chance(x, z, 2) * Math.PI * 2 };
}

/** A number from 0 to 1 that looks random from one cell to the next (an integer hash). */
function chance(x: number, z: number, salt: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
