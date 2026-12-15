import { MapData } from "./MapData";

/**
 * A 5x4 map, every cell has ground, with a blocking wall at (2,1) and a
 * non-blocking plant at (3,2). (4,3) has no ground.
 *
 *   z\x 0 1 2 3 4
 *   0   . . . . .
 *   1   . . W . .
 *   2   . . . p .
 *   3   . . . . _
 */
export function smallMap(): MapData {
  const ground = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) if (!(x === 4 && z === 3)) ground.push({ pack: "skate", model: "floor-concrete", x, z, rot: 0 });
  return MapData.parse({
    version: 1,
    width: 5,
    height: 4,
    spawn: { x: 1, z: 2 },
    ground,
    objects: [
      { pack: "shop", model: "wall", x: 2, z: 1, rot: 1, blocks: true },
      { pack: "forest", model: "plant", x: 3, z: 2, rot: 0, blocks: false },
    ],
  });
}

/**
 * A map drawn as rows (z = row index, x = column): "." ground, "#" blocking
 * object on ground, "_" no ground.
 */
export function gridMap(rows: readonly string[], spawn = { x: 0, z: 0 }): MapData {
  const ground = [];
  const objects = [];
  for (let z = 0; z < rows.length; z++) {
    for (let x = 0; x < rows[z].length; x++) {
      const c = rows[z][x];
      if (c === "_") continue;
      ground.push({ pack: "skate", model: "floor-concrete", x, z, rot: 0 });
      if (c === "#") objects.push({ pack: "shop", model: "wall", x, z, rot: 0, blocks: true });
    }
  }
  return MapData.parse({ version: 1, width: rows[0].length, height: rows.length, spawn, ground, objects });
}
