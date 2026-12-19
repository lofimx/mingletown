import type { Layer } from "./EditableTiles";

/** The catalogue the server embeds in the editor (Kenneytiny::Catalogue.as_json). */
export interface CataloguePack {
  readonly key: string;
  readonly name: string;
  readonly columns: number;
  readonly rows: number;
  /** Tile indices placed as ground. */
  readonly ground: readonly number[];
  /** Object tile indices that don't block walking by default. */
  readonly walkable: readonly number[];
  /** Object tile indices drawn under people by default (ground tiles are too). */
  readonly flat: readonly number[];
  /** Object tile indices drawn over people by default. */
  readonly overhead: readonly number[];
  /** Tile index (as a string key, from JSON) => what the action button does with it ("chest", "sign"). */
  readonly uses?: Readonly<Record<string, string>>;
  /** Tile index (as a string key, from JSON) => name. */
  readonly names: Readonly<Record<string, string>>;
}

export interface CatalogueStamp {
  readonly id: string;
  readonly pack: string;
  readonly name: string;
  readonly layer: "ground" | "objects";
  readonly rows: readonly (readonly (string | null)[])[];
}

export interface Catalogue {
  readonly packs: readonly CataloguePack[];
  readonly stamps: readonly CatalogueStamp[];
}

/** One thing the palette can place: a single tile or a stamp. */
export type Brush =
  | { readonly kind: "tile"; readonly tile: string; readonly name: string; readonly ground: boolean }
  | { readonly kind: "stamp"; readonly stamp: CatalogueStamp; readonly name: string };

/**
 * The editor's palette over the catalogue: names, which layer a tile goes on,
 * whether an object blocks walking by default, and search. Every tile on
 * every sheet can be placed, named or not; search finds named tiles and stamps.
 */
export class TilePalette {
  private readonly packs: ReadonlyMap<string, CataloguePack>;
  private readonly ground: ReadonlyMap<string, ReadonlySet<number>>;
  private readonly walkable: ReadonlyMap<string, ReadonlySet<number>>;
  private readonly flat: ReadonlyMap<string, ReadonlySet<number>>;
  private readonly overhead: ReadonlyMap<string, ReadonlySet<number>>;

  constructor(readonly catalogue: Catalogue) {
    this.packs = new Map(catalogue.packs.map((p) => [p.key, p]));
    this.ground = new Map(catalogue.packs.map((p) => [p.key, new Set(p.ground)]));
    this.walkable = new Map(catalogue.packs.map((p) => [p.key, new Set(p.walkable)]));
    this.flat = new Map(catalogue.packs.map((p) => [p.key, new Set(p.flat)]));
    this.overhead = new Map(catalogue.packs.map((p) => [p.key, new Set(p.overhead)]));
  }

  pack(key: string): CataloguePack | undefined {
    return this.packs.get(key);
  }

  /** "Grass", or "Town tile 57" for tiles with no name. */
  nameOf(tile: string): string {
    const [key, index] = split(tile);
    const pack = this.packs.get(key);
    if (!pack) return tile;
    return pack.names[String(index)] ?? `${pack.name} tile ${index}`;
  }

  /** A sign: the editor sets what it says (Kenneytiny::Catalogue's uses). */
  isSign(tile: string): boolean {
    const [key, index] = split(tile);
    return this.packs.get(key)?.uses?.[String(index)] === "sign";
  }

  /** Placed as ground (the floor layer) rather than as an object. */
  isGround(tile: string): boolean {
    const [key, index] = split(tile);
    return this.ground.get(key)?.has(index) ?? false;
  }

  /** Whether an object of this tile blocks walking unless the moderator says otherwise. */
  blocksByDefault(tile: string): boolean {
    const [key, index] = split(tile);
    return !(this.walkable.get(key)?.has(index) ?? false);
  }

  /** The layer an object of this tile is drawn on unless the moderator says otherwise (mirrors Catalogue.layer). */
  layerByDefault(tile: string): Layer {
    const [key, index] = split(tile);
    if (this.overhead.get(key)?.has(index)) return "overhead";
    return this.flat.get(key)?.has(index) || this.isGround(tile) ? "flat" : "standing";
  }

  /** What a newly placed object of this tile starts with. */
  defaults(tile: string): { blocks: boolean; layer: Layer } {
    return { blocks: this.blocksByDefault(tile), layer: this.layerByDefault(tile) };
  }

  tileBrush(tile: string): Brush {
    return { kind: "tile", tile, name: this.nameOf(tile), ground: this.isGround(tile) };
  }

  /** Every tile on a pack's sheet, in sheet order (left to right, top to bottom). */
  sheet(key: string): Brush[] {
    const pack = this.packs.get(key);
    if (!pack) return [];
    return Array.from({ length: pack.columns * pack.rows }, (_, i) => this.tileBrush(`${key}:${i}`));
  }

  /** A pack's stamps. */
  stampsOf(key: string): Brush[] {
    return this.catalogue.stamps.filter((s) => s.pack === key).map((stamp) => ({ kind: "stamp", stamp, name: stamp.name }));
  }

  /**
   * Named tiles and stamps whose name has every word of the query (in any
   * pack, or just `pack`), stamps first. An empty query lists the pack's named
   * tiles and stamps.
   */
  search(query: string, pack: string | null = null): Brush[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (name: string) => words.every((w) => name.toLowerCase().includes(w));
    const packs = pack ? this.catalogue.packs.filter((p) => p.key === pack) : this.catalogue.packs;
    const stamps = packs.flatMap((p) => this.stampsOf(p.key)).filter((b) => matches(b.name));
    const tiles = packs.flatMap((p) => Object.entries(p.names)
      .filter(([, name]) => matches(name))
      .map(([index]) => this.tileBrush(`${p.key}:${index}`)));
    return [...stamps, ...tiles];
  }
}

function split(tile: string): [string, number] {
  const [key, index] = tile.split(":");
  return [key, Number(index)];
}
