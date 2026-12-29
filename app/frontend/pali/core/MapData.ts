import type { Vec2 } from "../../framework/grid/types";
import { parseItems, type Item } from "./Items";
import { isLanguage, type LanguageCode } from "./Languages";

export type EraKey = "ancient" | "modern" | "dream";
const ERAS: readonly string[] = ["ancient", "modern", "dream"];
/** Where in the world (Pali::Region). */
export type RegionKey = "india" | "quebec" | "france" | "japan" | "gallia";
export const REGION_NAMES: Readonly<Record<RegionKey, string>> = { india: "India", quebec: "Québec", france: "France", japan: "Japan", gallia: "Gallia" };
export const REGIONS = Object.keys(REGION_NAMES) as readonly RegionKey[];

/** A model placed in one cell. rot is in quarter turns (0-3). */
export interface Placement {
  readonly model: string;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  /** How high it is, in half cells; on the ground if it doesn't say. */
  readonly level?: number;
}

export interface ObjectPlacement extends Placement {
  readonly blocks: boolean;
  /** In the way until this spell (an item key) is cast by it: core/Spells. */
  readonly spell?: string;
  /** Someone who isn't there until what's at another cell is done (the great dragon, once a friend). */
  readonly awaits?: Vec2;
  /** Part of a bar (a raised drawbridge, a hollow wall): in the way until it's lifted. */
  readonly bar?: string;
}

/** Walking onto this cell takes you to another map. */
export interface Portal {
  readonly x: number;
  readonly z: number;
  readonly to: string;
  readonly label: string;
  /** A gate: what you must carry to go through. */
  readonly needs: readonly Item[];
}

/** What +bag+ lacks to go through +portal+. */
export function missingFor(portal: Portal, bag: readonly Item[]): Item[] {
  return portal.needs.filter((n) => !bag.some((i) => i.key === n.key));
}

/** The place's own name, in canonical text, and its language (with its kana, in Japanese). */
export interface Place {
  readonly text: string;
  readonly reading: string | null;
  readonly lang: LanguageCode;
}

export class MapDataError extends Error {}

/** How high a level is, in cells. */
export const LEVEL = 0.5;

/** Immutable map description, parsed from pl_maps.map_data (see Pali::Map for the format). */
export class MapData {
  private readonly levels: ReadonlyMap<string, number>;

  private constructor(
    readonly era: EraKey,
    readonly region: RegionKey,
    readonly place: Place | null,
    readonly width: number,
    readonly height: number,
    readonly spawn: Vec2,
    readonly ground: readonly Placement[],
    readonly objects: readonly ObjectPlacement[],
    readonly portals: readonly Portal[],
  ) {
    this.levels = new Map(ground.flatMap((g) => (g.level ? [[`${g.x},${g.z}`, g.level]] : [])));
  }

  static parse(json: unknown): MapData {
    const data = asRecord(json, "map");
    if (!ERAS.includes(data.era as string)) throw new MapDataError(`era must be one of ${ERAS.join(", ")}`);
    const era = data.era as EraKey;
    const region = (data.region ?? "india") as RegionKey;
    if (!REGIONS.includes(region)) throw new MapDataError(`region must be one of ${REGIONS.join(", ")}`);
    const spawn = asRecord(data.spawn, "spawn");
    const ground = asArray(data.ground, "ground").map((g, i) => placement(g, `ground[${i}]`));
    const objects = asArray(data.objects ?? [], "objects").map((o, i) => ({
      ...placement(o, `objects[${i}]`),
      blocks: asRecord(o, `objects[${i}]`).blocks !== false,
      ...(typeof (o as Record<string, unknown>).spell === "string" ? { spell: (o as Record<string, unknown>).spell as string } : {}),
      ...awaits((o as Record<string, unknown>).awaits),
      ...(typeof (o as Record<string, unknown>).bar === "string" ? { bar: (o as Record<string, unknown>).bar as string } : {}),
    }));
    const portals = asArray(data.portals ?? [], "portals").map((p, i) => {
      const r = asRecord(p, `portals[${i}]`);
      return { x: asInt(r.x, `portals[${i}].x`), z: asInt(r.z, `portals[${i}].z`), to: asString(r.to, `portals[${i}].to`), label: asString(r.label, `portals[${i}].label`), needs: parseItems(r.needs) };
    });
    return new MapData(era, region, place(data.place), asInt(data.width, "width"), asInt(data.height, "height"),
      { x: asNumber(spawn.x, "spawn.x"), z: asNumber(spawn.z, "spawn.z") }, ground, objects, portals);
  }

  portalAt(cx: number, cz: number): Portal | undefined {
    return this.portals.find((p) => p.x === cx && p.z === cz);
  }

  /** How high you stand on a cell. */
  heightAt(at: Vec2): number {
    return (this.levels.get(`${Math.round(at.x)},${Math.round(at.z)}`) ?? 0) * LEVEL;
  }

  /** The heights there are to stand at, the highest first. */
  get heights(): number[] {
    return [...new Set([...this.levels.values()].map((level) => level * LEVEL))].sort((a, b) => b - a);
  }

  /** The bar on a cell, by name. */
  barAt(x: number, z: number): string | undefined {
    return this.objects.find((o) => o.bar && o.x === x && o.z === z)?.bar;
  }

  /** Every distinct model the map draws. */
  modelKeys(): string[] {
    return [...new Set([...this.ground, ...this.objects].map((p) => p.model))].sort();
  }
}

function awaits(value: unknown): { awaits?: Vec2 } {
  const { x, z } = (value ?? {}) as Record<string, unknown>;
  return Number.isInteger(x) && Number.isInteger(z) ? { awaits: { x: x as number, z: z as number } } : {};
}

function place(value: unknown): Place | null {
  if (value === undefined || value === null) return null;
  const p = asRecord(value, "place");
  const lang = p.lang;
  if (!isLanguage(lang)) throw new MapDataError("place.lang must be a language spoken here");
  return { text: asString(p.text, "place.text"), reading: typeof p.reading === "string" ? p.reading : null, lang };
}

function placement(value: unknown, path: string): Placement {
  const p = asRecord(value, path);
  return {
    model: asString(p.model, `${path}.model`),
    x: asInt(p.x, `${path}.x`),
    z: asInt(p.z, `${path}.z`),
    rot: p.rot === undefined ? 0 : asInt(p.rot, `${path}.rot`) % 4,
    ...(p.level === undefined ? {} : { level: asInt(p.level, `${path}.level`) }),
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
