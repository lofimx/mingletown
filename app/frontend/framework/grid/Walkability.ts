/** The parts of a world's map that decide where you can walk. */
export interface GridLayout {
  readonly width: number;
  readonly height: number;
  readonly ground: readonly { readonly x: number; readonly z: number }[];
  readonly objects: readonly { readonly x: number; readonly z: number; readonly blocks: boolean }[];
}

/** Which cells a player may stand in: cells with ground and no blocking object. */
export class Walkability {
  private constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly open: ReadonlySet<string>,
  ) {}

  static fromMap(map: GridLayout): Walkability {
    const open = new Set<string>();
    for (const g of map.ground) open.add(key(g.x, g.z));
    for (const o of map.objects) if (o.blocks) open.delete(key(o.x, o.z));
    return new Walkability(map.width, map.height, open);
  }

  isWalkableCell(cx: number, cz: number): boolean {
    if (cx < 0 || cz < 0 || cx >= this.width || cz >= this.height) return false;
    return this.open.has(key(cx, cz));
  }

  /** True if a body of the given radius centred at (x, z) touches only walkable cells. */
  canOccupy(x: number, z: number, radius = BODY_RADIUS): boolean {
    for (const dx of [-radius, radius]) {
      for (const dz of [-radius, radius]) {
        if (!this.isWalkableCell(Math.round(x + dx), Math.round(z + dz))) return false;
      }
    }
    return true;
  }
}

export const BODY_RADIUS = 0.25;

function key(x: number, z: number): string {
  return `${x},${z}`;
}
