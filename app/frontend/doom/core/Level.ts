import { nameAt } from "./Wad";

export interface Vertex { readonly x: number; readonly y: number }
export interface Sector {
  readonly floor: number;
  readonly ceiling: number;
  readonly floorFlat: string;
  readonly ceilingFlat: string;
  readonly light: number;
  readonly special: number;
  readonly tag: number;
}
export interface Side {
  readonly xOffset: number;
  readonly yOffset: number;
  readonly upper: string;
  readonly lower: string;
  readonly middle: string;
  readonly sector: number;
}
export interface Line {
  readonly from: number;
  readonly to: number;
  readonly flags: number;
  readonly special: number;
  readonly tag: number;
  readonly front: number;
  /** -1 for a one-sided line. */
  readonly back: number;
}
export interface Thing {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly type: number;
  readonly flags: number;
}

export const BLOCKING = 1;
export const TWO_SIDED = 4;
export const UPPER_UNPEGGED = 8;
export const LOWER_UNPEGGED = 16;
const NO_SIDE = 0xffff;

function records<T>(lump: DataView | undefined, name: string, size: number, read: (at: number) => T): T[] {
  if (!lump) throw new Error(`This map has no ${name}.`);
  const out: T[] = [];
  for (let at = 0; at + size <= lump.byteLength; at += size) out.push(read(at));
  return out;
}

/** A map in Doom's own format (pure), with every reference checked. */
export class Level {
  private constructor(
    readonly vertexes: readonly Vertex[],
    readonly sectors: readonly Sector[],
    readonly sides: readonly Side[],
    readonly lines: readonly Line[],
    readonly things: readonly Thing[],
  ) {}

  static parse(lumps: ReadonlyMap<string, DataView>): Level {
    const vertexes = records(lumps.get("VERTEXES"), "VERTEXES", 4, (at) => {
      const v = lumps.get("VERTEXES")!;
      return { x: v.getInt16(at, true), y: v.getInt16(at + 2, true) };
    });
    const s = lumps.get("SECTORS");
    const sectors = records(s, "SECTORS", 26, (at) => ({
      floor: s!.getInt16(at, true), ceiling: s!.getInt16(at + 2, true), floorFlat: nameAt(s!, at + 4), ceilingFlat: nameAt(s!, at + 12),
      light: s!.getInt16(at + 20, true), special: s!.getInt16(at + 22, true), tag: s!.getInt16(at + 24, true),
    }));
    const d = lumps.get("SIDEDEFS");
    const sides = records(d, "SIDEDEFS", 30, (at) => ({
      xOffset: d!.getInt16(at, true), yOffset: d!.getInt16(at + 2, true),
      upper: nameAt(d!, at + 4), lower: nameAt(d!, at + 12), middle: nameAt(d!, at + 20), sector: d!.getUint16(at + 28, true),
    }));
    const l = lumps.get("LINEDEFS");
    const lines = records(l, "LINEDEFS", 14, (at) => {
      const back = l!.getUint16(at + 12, true);
      return {
        from: l!.getUint16(at, true), to: l!.getUint16(at + 2, true), flags: l!.getUint16(at + 4, true),
        special: l!.getUint16(at + 6, true), tag: l!.getUint16(at + 8, true), front: l!.getUint16(at + 10, true), back: back === NO_SIDE ? -1 : back,
      };
    });
    const t = lumps.get("THINGS");
    const things = records(t, "THINGS", 10, (at) => ({
      x: t!.getInt16(at, true), y: t!.getInt16(at + 2, true), angle: t!.getInt16(at + 4, true), type: t!.getUint16(at + 6, true), flags: t!.getUint16(at + 8, true),
    }));
    for (const side of sides) if (side.sector >= sectors.length) throw new Error("A side refers to a sector that isn't there.");
    for (const line of lines) {
      if (line.from >= vertexes.length || line.to >= vertexes.length) throw new Error("A line refers to a vertex that isn't there.");
      if (line.front >= sides.length || line.back >= sides.length) throw new Error("A line refers to a side that isn't there.");
    }
    return new Level(vertexes, sectors, sides, lines, things);
  }

  frontSector(line: Line): number {
    return this.sides[line.front].sector;
  }

  /** The sector behind a two-sided line, or -1. */
  backSector(line: Line): number {
    return line.back < 0 ? -1 : this.sides[line.back].sector;
  }

  bounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    const xs = this.vertexes.map((v) => v.x);
    const ys = this.vertexes.map((v) => v.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  }
}
