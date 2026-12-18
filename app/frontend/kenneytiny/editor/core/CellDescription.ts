import type { EditableTiles } from "./EditableTiles";
import type { TilePalette } from "./TilePalette";

const LAYER_WORDS = { flat: ", under people", standing: "", overhead: ", over people" } as const;

/**
 * A cell in words, for the cursor announcement and the inspector heading:
 * "4, 7: Grass; Fence, blocks walking; portal to Dungeon; spawn point".
 */
export function describeCell(map: EditableTiles, palette: TilePalette, x: number, z: number, destinationName: (slug: string) => string): string {
  if (!map.inBounds(x, z)) return `${x}, ${z}: outside the map`;
  const parts: string[] = [];
  const ground = map.groundAt(x, z);
  parts.push(ground ? palette.nameOf(ground) : "no ground");
  for (const o of map.objectsAt(x, z)) parts.push(`${palette.nameOf(o.tile)}${o.blocks ? ", blocks walking" : ""}${LAYER_WORDS[o.layer]}`);
  const portal = map.portalAt(x, z);
  if (portal) parts.push(`portal to ${destinationName(portal.to)}`);
  if (map.spawn.x === x && map.spawn.z === z) parts.push("spawn point");
  return `${x}, ${z}: ${parts.join("; ")}`;
}
