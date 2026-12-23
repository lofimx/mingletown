import type { Vec2 } from "../../framework/grid/types";

/** One cell of the framework's grid is 64 map units (a floor flat). */
export const CELL = 64;

/**
 * Map units and the framework's cells and facings (pure; as Doom::Units on
 * the server): cells count from the map's top-left (+origin+: least x,
 * greatest y), z grows south, and a whole number is a cell's middle.
 * Facing f walks along (sin f, cos f) in cells; Doom's angles are
 * anticlockwise from east.
 */
export class Units {
  constructor(readonly originX: number, readonly originY: number) {}

  cell(x: number, y: number): Vec2 {
    return { x: (x - this.originX) / CELL - 0.5, z: (this.originY - y) / CELL - 0.5 };
  }

  mapUnits(cell: Vec2): { x: number; y: number } {
    return { x: this.originX + (cell.x + 0.5) * CELL, y: this.originY - (cell.z + 0.5) * CELL };
  }

  static facing(angle: number): number {
    const f = (((angle + Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return f > Math.PI ? f - Math.PI * 2 : f;
  }

  static angle(facing: number): number {
    return facing - Math.PI / 2;
  }
}
