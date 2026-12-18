import type { Vec2 } from "../../framework/grid/types";
import type { Layer } from "./DepthOrder";

const LAYERS: readonly string[] = ["flat", "standing", "overhead"];

/** Tiles are 16 x 16 px. */
export const TILE_PX = 16;
const ROWS = 11;
/** Each Tiny pack's sheet width in tiles (mirrors Kenneytiny::Tile::PACKS). */
export const PACKS: Readonly<Record<string, number>> = { town: 12, dungeon: 12, battle: 18, ski: 12, farm: 12, factory: 12, city: 12 };

export class TileMapError extends Error {}

/** One tile on a pack's sprite sheet, written "<pack>:<index>" in map data. */
export interface TileRef {
  readonly pack: string;
  readonly index: number;
}

export interface GroundCell {
  readonly tile: TileRef;
  readonly x: number;
  readonly z: number;
}

export interface TileObject extends GroundCell {
  readonly blocks: boolean;
  /** Drawn under people (flat), in depth order with them (standing), or over them (overhead). */
  readonly layer: Layer;
}

export interface Portal {
  readonly x: number;
  readonly z: number;
  readonly to: string;
  readonly label: string;
}

export function parseTile(ref: string): TileRef {
  const match = typeof ref === "string" ? /^([a-z]+):(\d+)$/.exec(ref) : null;
  const index = match ? Number(match[2]) : NaN;
  const columns = match ? PACKS[match[1]] : undefined;
  if (!match || !Object.hasOwn(PACKS, match[1]) || !columns || index >= columns * ROWS) {
    throw new TileMapError(`unknown tile ${JSON.stringify(ref)}`);
  }
  return { pack: match[1], index };
}

/** Where a tile sits on its sheet, in sheet pixels. */
export function sourceOf(tile: TileRef): { sx: number; sy: number } {
  const columns = PACKS[tile.pack];
  return { sx: (tile.index % columns) * TILE_PX, sy: Math.floor(tile.index / columns) * TILE_PX };
}

/**
 * A Kenney Tiny map, parsed from map_data (see Kenneytiny::Map). x is the
 * column and z the row; one cell is one tile. Immutable.
 */
export class TileMap {
  private constructor(
    readonly width: number,
    readonly height: number,
    readonly spawn: Vec2,
    readonly ground: readonly GroundCell[],
    readonly objects: readonly TileObject[],
    readonly portals: readonly Portal[],
  ) {}

  static parse(json: unknown): TileMap {
    const data = record(json, "map data");
    const width = positiveInt(data.width, "width");
    const height = positiveInt(data.height, "height");
    const inside = (cell: Record<string, unknown>, what: string): Vec2 => {
      const x = int(cell.x, `${what} x`);
      const z = int(cell.z, `${what} z`);
      if (x < 0 || z < 0 || x >= width || z >= height) throw new TileMapError(`${what} (${x}, ${z}) is outside the map`);
      return { x, z };
    };
    const spawnData = record(data.spawn, "spawn");
    const spawn = { x: number(spawnData.x, "spawn x"), z: number(spawnData.z, "spawn z") };
    const ground = list(data.ground, "ground").map((g) => {
      const cell = record(g, "ground cell");
      return { tile: parseTile(cell.tile as string), ...inside(cell, "ground cell") };
    });
    const objects = list(data.objects ?? [], "objects").map((o) => {
      const cell = record(o, "object");
      const layer = cell.layer ?? "standing";
      if (typeof layer !== "string" || !LAYERS.includes(layer)) throw new TileMapError(`unknown layer ${JSON.stringify(layer)}`);
      return { tile: parseTile(cell.tile as string), ...inside(cell, "object"), blocks: cell.blocks === true, layer: layer as Layer };
    });
    const portals = list(data.portals ?? [], "portals").map((p) => {
      const cell = record(p, "portal");
      if (typeof cell.to !== "string" || !cell.to || typeof cell.label !== "string") throw new TileMapError("a portal needs a destination and a label");
      return { ...inside(cell, "portal"), to: cell.to, label: cell.label };
    });
    return new TileMap(width, height, spawn, ground, objects, portals);
  }

  portalAt(x: number, z: number): Portal | undefined {
    return this.portals.find((p) => p.x === x && p.z === z);
  }

  /** The packs whose sheets this map draws from. */
  packs(): string[] {
    return [...new Set([...this.ground, ...this.objects].map((c) => c.tile.pack))];
  }
}

function record(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new TileMapError(`${what} is not an object`);
  return value as Record<string, unknown>;
}

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new TileMapError(`${what} is not a list`);
  return value;
}

function number(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TileMapError(`${what} is not a number`);
  return value;
}

function int(value: unknown, what: string): number {
  const n = number(value, what);
  if (!Number.isInteger(n)) throw new TileMapError(`${what} is not a whole number`);
  return n;
}

function positiveInt(value: unknown, what: string): number {
  const n = int(value, what);
  if (n <= 0) throw new TileMapError(`${what} must be positive`);
  return n;
}
