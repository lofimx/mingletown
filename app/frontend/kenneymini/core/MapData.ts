import type { Vec2 } from "../../framework/grid/types";

/** A model placed in one cell. rot is in quarter turns (0-3). */
export interface Placement {
  readonly pack: string;
  readonly model: string;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
}

export interface ObjectPlacement extends Placement {
  readonly blocks: boolean;
}

/** Walking onto this cell takes you to another map. */
export interface Portal {
  readonly x: number;
  readonly z: number;
  readonly to: string;
  readonly label: string;
}

export class MapDataError extends Error {}

/**
 * Immutable map description, parsed from km_maps.map_data
 * (see Kenneymini::SeedMap for the format).
 */
export class MapData {
  private constructor(
    readonly width: number,
    readonly height: number,
    readonly spawn: Vec2,
    readonly ground: readonly Placement[],
    readonly objects: readonly ObjectPlacement[],
    readonly portals: readonly Portal[],
  ) {}

  static parse(json: unknown): MapData {
    const data = asRecord(json, "map");
    const width = asInt(data.width, "width");
    const height = asInt(data.height, "height");
    const spawn = asRecord(data.spawn, "spawn");
    const ground = asArray(data.ground, "ground").map((g, i) => placement(g, `ground[${i}]`));
    const objects = asArray(data.objects ?? [], "objects").map((o, i) => ({
      ...placement(o, `objects[${i}]`),
      blocks: asRecord(o, `objects[${i}]`).blocks !== false,
    }));
    const portals = asArray(data.portals ?? [], "portals").map((p, i) => {
      const r = asRecord(p, `portals[${i}]`);
      return {
        x: asInt(r.x, `portals[${i}].x`),
        z: asInt(r.z, `portals[${i}].z`),
        to: asString(r.to, `portals[${i}].to`),
        label: asString(r.label, `portals[${i}].label`),
      };
    });
    return new MapData(width, height, { x: asNumber(spawn.x, "spawn.x"), z: asNumber(spawn.z, "spawn.z") }, ground, objects, portals);
  }

  portalAt(cx: number, cz: number): Portal | undefined {
    return this.portals.find((p) => p.x === cx && p.z === cz);
  }

  /** Every distinct "pack/model" the map needs loaded. */
  modelKeys(): string[] {
    const keys = new Set<string>();
    for (const p of [...this.ground, ...this.objects]) keys.add(`${p.pack}/${p.model}`);
    return [...keys].sort();
  }
}

function placement(value: unknown, path: string): Placement {
  const p = asRecord(value, path);
  return {
    pack: asString(p.pack, `${path}.pack`),
    model: asString(p.model, `${path}.model`),
    x: asInt(p.x, `${path}.x`),
    z: asInt(p.z, `${path}.z`),
    rot: p.rot === undefined ? 0 : asInt(p.rot, `${path}.rot`) % 4,
  };
}

function asRecord(v: unknown, path: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new MapDataError(`${path} must be an object`);
  return v as Record<string, unknown>;
}

function asArray(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new MapDataError(`${path} must be an array`);
  return v;
}

function asNumber(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new MapDataError(`${path} must be a number`);
  return v;
}

function asInt(v: unknown, path: string): number {
  const n = asNumber(v, path);
  if (!Number.isInteger(n)) throw new MapDataError(`${path} must be an integer`);
  return n;
}

function asString(v: unknown, path: string): string {
  if (typeof v !== "string" || v.length === 0) throw new MapDataError(`${path} must be a non-empty string`);
  return v;
}
