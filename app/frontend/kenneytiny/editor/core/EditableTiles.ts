import type { SignSpec } from "../../../framework/editor/SignFields";

/**
 * The Kenney Tiny map being edited: immutable. Every operation returns a new
 * map (or this same map when nothing changed, so History can compare by
 * reference). Cells are keyed "x,z". Each cell has at most one ground tile, a
 * stack of objects (bottom first) and at most one portal. Tiles are written
 * "<pack>:<index>", as in map_data.
 */
/** How an object is drawn: under people (flat), in depth order with them (standing), or over them (overhead). */
export type Layer = "flat" | "standing" | "overhead";


export interface PlacedTile {
  readonly tile: string;
  readonly blocks: boolean;
  readonly layer: Layer;
  /** Signs only. */
  readonly sign?: SignSpec;
}

/** An object's defaults when it's placed (from the catalogue). */
export type ObjectDefaults = (tile: string) => { readonly blocks: boolean; readonly layer: Layer };

export interface PortalSpec {
  readonly to: string;
  readonly label: string;
  readonly arrive: { readonly x: number; readonly z: number };
}

export interface Cell {
  readonly x: number;
  readonly z: number;
}

/** A multi-tile piece: rows of tiles, top to bottom, null for a gap. */
export interface StampShape {
  readonly layer: "ground" | "objects";
  readonly rows: readonly (readonly (string | null)[])[];
}

export const MIN_SIZE = 4;
export const MAX_SIZE = 64;
export const MAX_STACK = 8;

export function cellKey(x: number, z: number): string {
  return `${x},${z}`;
}

export function parseKey(key: string): Cell {
  const [x, z] = key.split(",").map(Number);
  return { x, z };
}

export class EditableTiles {
  private constructor(
    readonly width: number,
    readonly height: number,
    readonly spawn: Cell,
    private readonly ground: ReadonlyMap<string, string>,
    private readonly objects: ReadonlyMap<string, readonly PlacedTile[]>,
    private readonly portals: ReadonlyMap<string, PortalSpec>,
  ) {}

  /** From kt_maps.map_data (as saved by the server). */
  static fromMapData(data: unknown): EditableTiles {
    const d = (data ?? {}) as Record<string, any>;
    const ground = new Map<string, string>();
    for (const g of d.ground ?? []) ground.set(cellKey(g.x, g.z), g.tile);
    const objects = new Map<string, PlacedTile[]>();
    for (const o of d.objects ?? []) {
      const key = cellKey(o.x, o.z);
      const placed: PlacedTile = { tile: o.tile, blocks: o.blocks === true, layer: o.layer ?? "standing" };
      const sign = o.sign ? { sign: { text: String(o.sign.text ?? ""), dynamic: o.sign.dynamic === true } } : {};
      objects.set(key, [...(objects.get(key) ?? []), { ...placed, ...sign }]);
    }
    const portals = new Map<string, PortalSpec>();
    for (const p of d.portals ?? []) portals.set(cellKey(p.x, p.z), { to: p.to, label: p.label, arrive: { x: p.arrive?.x ?? 0, z: p.arrive?.z ?? 0 } });
    return new EditableTiles(d.width, d.height, { x: d.spawn?.x ?? 0, z: d.spawn?.z ?? 0 }, ground, objects, portals);
  }

  /** Back to map_data, in a stable order (row by row, stacks bottom first). */
  toMapData(): Record<string, unknown> {
    const order = (a: string, b: string) => {
      const [p, q] = [parseKey(a), parseKey(b)];
      return p.z - q.z || p.x - q.x;
    };
    const ground = [...this.ground.keys()].sort(order).map((k) => ({ ...parseKey(k), tile: this.ground.get(k)! }));
    const objects = [...this.objects.keys()].sort(order).flatMap((k) => this.objects.get(k)!.map((o) => ({ ...parseKey(k), ...o })));
    const portals = [...this.portals.keys()].sort(order).map((k) => ({ ...parseKey(k), ...this.portals.get(k)! }));
    return { version: 1, width: this.width, height: this.height, spawn: { ...this.spawn }, ground, objects, portals };
  }

  inBounds(x: number, z: number): boolean {
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < this.width && z < this.height;
  }

  groundAt(x: number, z: number): string | null {
    return this.ground.get(cellKey(x, z)) ?? null;
  }

  objectsAt(x: number, z: number): readonly PlacedTile[] {
    return this.objects.get(cellKey(x, z)) ?? [];
  }

  portalAt(x: number, z: number): PortalSpec | null {
    return this.portals.get(cellKey(x, z)) ?? null;
  }

  allPortals(): (Cell & PortalSpec)[] {
    return [...this.portals].map(([k, p]) => ({ ...parseKey(k), ...p }));
  }

  /** Every ground tile and object, for drawing: ground first, then objects row by row. */
  layers(): { ground: (Cell & { tile: string })[]; objects: (Cell & PlacedTile)[] } {
    return {
      ground: [...this.ground].map(([k, tile]) => ({ ...parseKey(k), tile })),
      objects: [...this.objects].flatMap(([k, stack]) => stack.map((o) => ({ ...parseKey(k), ...o }))),
    };
  }

  /** Has ground and nothing blocking: somewhere a player can stand. */
  isOpen(x: number, z: number): boolean {
    return this.groundAt(x, z) !== null && !this.objectsAt(x, z).some((o) => o.blocks);
  }

  paintGround(x: number, z: number, tile: string): EditableTiles {
    if (!this.inBounds(x, z) || this.groundAt(x, z) === tile) return this;
    return this.with({ ground: withEntry(this.ground, cellKey(x, z), tile) });
  }

  /**
   * Flood fill: repaints the cell and every cell connected to it (up, down,
   * left, right) with the same ground tile (or none). One edit, so one undo.
   */
  fillGround(x: number, z: number, tile: string): { map: EditableTiles; filled: number } {
    if (!this.inBounds(x, z)) return { map: this, filled: 0 };
    const target = this.groundAt(x, z);
    if (target === tile) return { map: this, filled: 0 };
    const ground = new Map(this.ground);
    const seen = new Set([cellKey(x, z)]);
    const queue: Cell[] = [{ x, z }];
    for (let cell = queue.shift(); cell; cell = queue.shift()) {
      ground.set(cellKey(cell.x, cell.z), tile);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { x: cell.x + dx, z: cell.z + dz };
        const key = cellKey(next.x, next.z);
        if (seen.has(key) || !this.inBounds(next.x, next.z) || this.groundAt(next.x, next.z) !== target) continue;
        seen.add(key);
        queue.push(next);
      }
    }
    return { map: this.with({ ground }), filled: seen.size };
  }

  eraseGround(x: number, z: number): EditableTiles {
    return this.groundAt(x, z) ? this.with({ ground: withoutEntry(this.ground, cellKey(x, z)) }) : this;
  }

  /** Adds an object on top of the cell's stack (no-op when the stack is full). */
  addObject(x: number, z: number, tile: string, blocks: boolean, layer: Layer): EditableTiles {
    const stack = this.objectsAt(x, z);
    if (!this.inBounds(x, z) || stack.length >= MAX_STACK) return this;
    const top = stack[stack.length - 1];
    if (top && top.tile === tile) return this; // painting over the same tile doesn't pile up copies
    return this.withStack(x, z, [...stack, { tile, blocks, layer }]);
  }

  /** Removes one object (default: the top one). */
  removeObject(x: number, z: number, index = this.objectsAt(x, z).length - 1): EditableTiles {
    const stack = this.objectsAt(x, z);
    if (index < 0 || index >= stack.length) return this;
    return this.withStack(x, z, stack.filter((_, i) => i !== index));
  }

  setBlocks(x: number, z: number, index: number, blocks: boolean): EditableTiles {
    const o = this.objectsAt(x, z)[index];
    return o && o.blocks !== blocks ? this.updateObject(x, z, index, { blocks }) : this;
  }

  setLayer(x: number, z: number, index: number, layer: Layer): EditableTiles {
    const o = this.objectsAt(x, z)[index];
    return o && o.layer !== layer ? this.updateObject(x, z, index, { layer }) : this;
  }

  setSign(x: number, z: number, index: number, sign: SignSpec): EditableTiles {
    const o = this.objectsAt(x, z)[index];
    if (!o || (o.sign?.text === sign.text && o.sign?.dynamic === sign.dynamic)) return this;
    return this.updateObject(x, z, index, { sign: { ...sign } });
  }

  /**
   * Places a stamp with its top-left tile at (x, z). Parts outside the map are
   * left off. Ground stamps paint ground; object stamps add objects, each
   * with the blocking and layer `defaults` gives it.
   */
  stamp(x: number, z: number, shape: StampShape, defaults: ObjectDefaults): EditableTiles {
    let map: EditableTiles = this;
    shape.rows.forEach((row, dz) => row.forEach((tile, dx) => {
      if (!tile) return;
      if (shape.layer === "ground") return void (map = map.paintGround(x + dx, z + dz, tile));
      const { blocks, layer } = defaults(tile);
      map = map.addObject(x + dx, z + dz, tile, blocks, layer);
    }));
    return map;
  }

  setSpawn(x: number, z: number): EditableTiles {
    if (!this.inBounds(x, z) || (this.spawn.x === x && this.spawn.z === z)) return this;
    return this.with({ spawn: { x, z } });
  }

  setPortal(x: number, z: number, spec: PortalSpec): EditableTiles {
    if (!this.inBounds(x, z)) return this;
    return this.with({ portals: withEntry(this.portals, cellKey(x, z), { ...spec, label: spec.label.trim(), arrive: { ...spec.arrive } }) });
  }

  removePortal(x: number, z: number): EditableTiles {
    return this.portalAt(x, z) ? this.with({ portals: withoutEntry(this.portals, cellKey(x, z)) }) : this;
  }

  /** The eraser: removes the top object, else the portal, else the ground (one step at a time). */
  eraseTop(x: number, z: number): EditableTiles {
    if (this.objectsAt(x, z).length) return this.removeObject(x, z);
    if (this.portalAt(x, z)) return this.removePortal(x, z);
    return this.eraseGround(x, z);
  }

  /** Changes the size; content outside is dropped, new cells get `fill` as their ground (if given). */
  resize(width: number, height: number, fill: string | null): EditableTiles {
    const w = clamp(Math.round(width), MIN_SIZE, MAX_SIZE);
    const h = clamp(Math.round(height), MIN_SIZE, MAX_SIZE);
    if (w === this.width && h === this.height) return this;
    const inside = (k: string) => {
      const c = parseKey(k);
      return c.x < w && c.z < h;
    };
    const ground = new Map([...this.ground].filter(([k]) => inside(k)));
    if (fill) {
      for (let x = 0; x < w; x++) for (let z = 0; z < h; z++) if (x >= this.width || z >= this.height) ground.set(cellKey(x, z), fill);
    }
    const spawn = { x: Math.min(this.spawn.x, w - 1), z: Math.min(this.spawn.z, h - 1) };
    return new EditableTiles(w, h, spawn, ground, new Map([...this.objects].filter(([k]) => inside(k))), new Map([...this.portals].filter(([k]) => inside(k))));
  }

  /** Problems that would stop the server accepting the map. */
  problems(): string[] {
    const out: string[] = [];
    if (!this.isOpen(this.spawn.x, this.spawn.z)) out.push("The spawn point must be on ground with nothing blocking it.");
    for (const p of this.allPortals()) {
      if (!this.isOpen(p.x, p.z)) out.push(`The portal at ${p.x}, ${p.z} must be on ground with nothing blocking it.`);
      if (!p.label) out.push(`The portal at ${p.x}, ${p.z} needs a label.`);
    }
    return out;
  }

  private updateObject(x: number, z: number, index: number, changes: Partial<PlacedTile>): EditableTiles {
    return this.withStack(x, z, this.objectsAt(x, z).map((o, i) => (i === index ? { ...o, ...changes } : o)));
  }

  private withStack(x: number, z: number, stack: readonly PlacedTile[]): EditableTiles {
    const key = cellKey(x, z);
    return this.with({ objects: stack.length ? withEntry(this.objects, key, stack) : withoutEntry(this.objects, key) });
  }

  private with(changes: Partial<{ spawn: Cell; ground: ReadonlyMap<string, string>; objects: ReadonlyMap<string, readonly PlacedTile[]>; portals: ReadonlyMap<string, PortalSpec> }>): EditableTiles {
    return new EditableTiles(
      this.width, this.height,
      changes.spawn ?? this.spawn,
      changes.ground ?? this.ground,
      changes.objects ?? this.objects,
      changes.portals ?? this.portals,
    );
  }
}

function withEntry<V>(map: ReadonlyMap<string, V>, key: string, value: V): Map<string, V> {
  const next = new Map(map);
  next.set(key, value);
  return next;
}

function withoutEntry<V>(map: ReadonlyMap<string, V>, key: string): Map<string, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
