import type { EditableMap } from "./EditableMap";
import type { Palette } from "./Palette";

/**
 * A cell in words, for the cursor announcement and the inspector heading:
 * "4, 7: Floor wood (Shop); Wall (Shop), blocks walking; portal to Plaza; spawn point".
 */
export function describeCell(map: EditableMap, palette: Palette, x: number, z: number, destinationName: (slug: string) => string): string {
  if (!map.inBounds(x, z)) return `${x}, ${z}: outside the map`;
  const parts: string[] = [];
  const floor = map.floorAt(x, z);
  parts.push(floor ? palette.labelOf(floor) : "no floor");
  for (const o of map.objectsAt(x, z)) parts.push(`${palette.labelOf(o)}${o.blocks ? ", blocks walking" : ""}`);
  const portal = map.portalAt(x, z);
  if (portal) parts.push(`portal to ${destinationName(portal.to)}`);
  if (map.spawn.x === x && map.spawn.z === z) parts.push("spawn point");
  return `${x}, ${z}: ${parts.join("; ")}`;
}
