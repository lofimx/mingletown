import type { MapData, Portal } from "./MapData";
import type { Vec2 } from "./types";

/**
 * Fires a portal only when you *step onto* its cell, never because you
 * started (or arrived) standing on one. Immutable.
 */
export class PortalWatch {
  private constructor(private readonly lastCell: string) {}

  static at(pos: Vec2): PortalWatch {
    return new PortalWatch(cellKey(pos));
  }

  observe(pos: Vec2, map: MapData): [PortalWatch, Portal | null] {
    const cell = cellKey(pos);
    if (cell === this.lastCell) return [this, null];
    return [new PortalWatch(cell), map.portalAt(Math.round(pos.x), Math.round(pos.z)) ?? null];
  }
}

function cellKey(pos: Vec2): string {
  return `${Math.round(pos.x)},${Math.round(pos.z)}`;
}
