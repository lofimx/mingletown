import type { Vec2 } from "./types";

/** Anything that can say which portal (if any) is on a cell. */
export interface PortalLookup<P> {
  portalAt(x: number, z: number): P | undefined;
}

/**
 * Fires a portal only when you *step onto* its cell, never because you
 * started (or arrived) standing on one. Immutable.
 */
export class PortalWatch {
  private constructor(private readonly lastCell: string) {}

  static at(pos: Vec2): PortalWatch {
    return new PortalWatch(cellKey(pos));
  }

  observe<P>(pos: Vec2, map: PortalLookup<P>): [PortalWatch, P | null] {
    const cell = cellKey(pos);
    if (cell === this.lastCell) return [this, null];
    return [new PortalWatch(cell), map.portalAt(Math.round(pos.x), Math.round(pos.z)) ?? null];
  }
}

function cellKey(pos: Vec2): string {
  return `${Math.round(pos.x)},${Math.round(pos.z)}`;
}
