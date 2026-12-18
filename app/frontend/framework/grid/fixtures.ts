import type { GridLayout } from "./Walkability";

/**
 * A 5x4 grid, every cell has ground, with a blocking wall at (2,1) and a
 * non-blocking plant at (3,2). (4,3) has no ground.
 *
 *   z\x 0 1 2 3 4
 *   0   . . . . .
 *   1   . . W . .
 *   2   . . . p .
 *   3   . . . . _
 */
export function smallGrid(): GridLayout {
  return gridOf([".....", "..#..", "...p.", "...._"]);
}

/**
 * A grid drawn as rows (z = row index, x = column): "." ground, "#" blocking
 * object on ground, "p" non-blocking object on ground, "_" no ground.
 */
export function gridOf(rows: readonly string[]): GridLayout {
  const ground = [];
  const objects = [];
  for (let z = 0; z < rows.length; z++) {
    for (let x = 0; x < rows[z].length; x++) {
      const c = rows[z][x];
      if (c === "_") continue;
      ground.push({ x, z });
      if (c === "#" || c === "p") objects.push({ x, z, blocks: c === "#" });
    }
  }
  return { width: rows[0].length, height: rows.length, ground, objects };
}
