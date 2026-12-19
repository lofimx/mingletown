import type { SignSpec } from "../../../framework/editor/SignFields";
/**
 * The map being edited: immutable. Every operation returns a new map (or this
 * same map when nothing changed, so History and the renderer can compare by
 * reference). Cells are keyed "x,z". Each cell has at most one floor tile, a
 * stack of objects (bottom first) and at most one portal.
 */
export interface ModelRef {
  readonly pack: string;
  readonly model: string;
}

export interface Floor extends ModelRef {
  readonly rot: number;
}

export interface PlacedObject extends ModelRef {
  readonly rot: number;
  readonly blocks: boolean;
  /** Signs only. */
  readonly sign?: SignSpec;
}

export interface PortalSpec {
  readonly to: string;
  readonly label: string;
  readonly arrive: { readonly x: number; readonly z: number };
}

export interface Cell {
  readonly x: number;
  readonly z: number;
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

export class EditableMap {
  private constructor(
    readonly width: number,
    readonly height: number,
    readonly spawn: Cell,
    private readonly floors: ReadonlyMap<string, Floor>,
    private readonly objects: ReadonlyMap<string, readonly PlacedObject[]>,
    private readonly portals: ReadonlyMap<string, PortalSpec>,
  ) {}

  /** From km_maps.map_data (as saved by the server). */
  static fromMapData(data: unknown): EditableMap {
    const d = (data ?? {}) as Record<string, any>;
    const floors = new Map<string, Floor>();
    for (const g of d.ground ?? []) floors.set(cellKey(g.x, g.z), { pack: g.pack, model: g.model, rot: g.rot ?? 0 });
    const objects = new Map<string, PlacedObject[]>();
    for (const o of d.objects ?? []) {
      const key = cellKey(o.x, o.z);
      const sign = o.sign ? { sign: { text: String(o.sign.text ?? ""), dynamic: o.sign.dynamic === true } } : {};
      objects.set(key, [...(objects.get(key) ?? []), { pack: o.pack, model: o.model, rot: o.rot ?? 0, blocks: o.blocks !== false, ...sign }]);
    }
    const portals = new Map<string, PortalSpec>();
    for (const p of d.portals ?? []) portals.set(cellKey(p.x, p.z), { to: p.to, label: p.label, arrive: { x: p.arrive?.x ?? 0, z: p.arrive?.z ?? 0 } });
    return new EditableMap(d.width, d.height, { x: d.spawn?.x ?? 0, z: d.spawn?.z ?? 0 }, floors, objects, portals);
  }

  /** Back to map_data, in a stable order (row by row, stacks bottom first). */
  toMapData(): Record<string, unknown> {
    const order = (a: string, b: string) => {
      const [p, q] = [parseKey(a), parseKey(b)];
      return p.z - q.z || p.x - q.x;
    };
    const ground = [...this.floors.keys()].sort(order).map((k) => ({ ...this.floors.get(k)!, ...parseKey(k) }));
    const objects = [...this.objects.keys()].sort(order).flatMap((k) => this.objects.get(k)!.map((o) => ({ ...o, ...parseKey(k) })));
    const portals = [...this.portals.keys()].sort(order).map((k) => ({ ...parseKey(k), ...this.portals.get(k)! }));
    return { version: 1, width: this.width, height: this.height, spawn: { ...this.spawn }, ground, objects, portals };
  }

  inBounds(x: number, z: number): boolean {
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < this.width && z < this.height;
  }

  floorAt(x: number, z: number): Floor | null {
    return this.floors.get(cellKey(x, z)) ?? null;
  }

  objectsAt(x: number, z: number): readonly PlacedObject[] {
    return this.objects.get(cellKey(x, z)) ?? [];
  }

  portalAt(x: number, z: number): PortalSpec | null {
    return this.portals.get(cellKey(x, z)) ?? null;
  }

  /** Every portal, by cell. */
  allPortals(): (Cell & PortalSpec)[] {
    return [...this.portals].map(([k, p]) => ({ ...parseKey(k), ...p }));
  }

  /** Has a floor and nothing blocking: somewhere a player can stand. */
  isOpen(x: number, z: number): boolean {
    return this.floorAt(x, z) !== null && !this.objectsAt(x, z).some((o) => o.blocks);
  }

  paintFloor(x: number, z: number, model: ModelRef, rot = 0): EditableMap {
    if (!this.inBounds(x, z)) return this;
    const current = this.floorAt(x, z);
    if (current && current.pack === model.pack && current.model === model.model && current.rot === rot) return this;
    return this.with({ floors: withEntry(this.floors, cellKey(x, z), { pack: model.pack, model: model.model, rot }) });
  }

  /**
   * Flood fill: repaints the cell and every cell connected to it (up, down,
   * left, right) that has the same floor model (or no floor), ignoring
   * objects and rotation. One edit, so one undo.
   */
  fillFloor(x: number, z: number, model: ModelRef): { map: EditableMap; filled: number } {
    if (!this.inBounds(x, z)) return { map: this, filled: 0 };
    const target = this.floorAt(x, z);
    const same = (f: Floor | null) => (f && target ? f.pack === target.pack && f.model === target.model : f === target);
    if (target && target.pack === model.pack && target.model === model.model) return { map: this, filled: 0 };

    const floors = new Map(this.floors);
    const seen = new Set([cellKey(x, z)]);
    const queue: Cell[] = [{ x, z }];
    for (let cell = queue.shift(); cell; cell = queue.shift()) {
      floors.set(cellKey(cell.x, cell.z), { pack: model.pack, model: model.model, rot: 0 });
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { x: cell.x + dx, z: cell.z + dz };
        const key = cellKey(next.x, next.z);
        if (seen.has(key) || !this.inBounds(next.x, next.z) || !same(this.floorAt(next.x, next.z))) continue;
        seen.add(key);
        queue.push(next);
      }
    }
    return { map: this.with({ floors }), filled: seen.size };
  }

  eraseFloor(x: number, z: number): EditableMap {
    if (!this.floorAt(x, z)) return this;
    return this.with({ floors: withoutEntry(this.floors, cellKey(x, z)) });
  }

  rotateFloor(x: number, z: number): EditableMap {
    const f = this.floorAt(x, z);
    return f ? this.with({ floors: withEntry(this.floors, cellKey(x, z), { ...f, rot: (f.rot + 1) % 4 }) }) : this;
  }

  /** Adds an object on top of the cell's stack (no-op when the stack is full). */
  addObject(x: number, z: number, model: ModelRef, blocks: boolean, rot = 0): EditableMap {
    const stack = this.objectsAt(x, z);
    if (!this.inBounds(x, z) || stack.length >= MAX_STACK) return this;
    return this.withStack(x, z, [...stack, { pack: model.pack, model: model.model, rot, blocks }]);
  }

  /** Removes one object (default: the top one). */
  removeObject(x: number, z: number, index = this.objectsAt(x, z).length - 1): EditableMap {
    const stack = this.objectsAt(x, z);
    if (index < 0 || index >= stack.length) return this;
    return this.withStack(x, z, stack.filter((_, i) => i !== index));
  }

  rotateObject(x: number, z: number, index = this.objectsAt(x, z).length - 1): EditableMap {
    return this.updateObject(x, z, index, (o) => ({ ...o, rot: (o.rot + 1) % 4 }));
  }

  setBlocks(x: number, z: number, index: number, blocks: boolean): EditableMap {
    const o = this.objectsAt(x, z)[index];
    return o && o.blocks !== blocks ? this.updateObject(x, z, index, (p) => ({ ...p, blocks })) : this;
  }

  setSign(x: number, z: number, index: number, sign: SignSpec): EditableMap {
    const o = this.objectsAt(x, z)[index];
    if (!o || (o.sign?.text === sign.text && o.sign?.dynamic === sign.dynamic)) return this;
    return this.updateObject(x, z, index, (p) => ({ ...p, sign: { ...sign } }));
  }

  setSpawn(x: number, z: number): EditableMap {
    if (!this.inBounds(x, z) || (this.spawn.x === x && this.spawn.z === z)) return this;
    return this.with({ spawn: { x, z } });
  }

  setPortal(x: number, z: number, spec: PortalSpec): EditableMap {
    if (!this.inBounds(x, z)) return this;
    const label = spec.label.trim();
    return this.with({ portals: withEntry(this.portals, cellKey(x, z), { ...spec, label, arrive: { ...spec.arrive } }) });
  }

  removePortal(x: number, z: number): EditableMap {
    return this.portalAt(x, z) ? this.with({ portals: withoutEntry(this.portals, cellKey(x, z)) }) : this;
  }

  /**
   * The eraser: removes the top object, else the portal, else the floor.
   * (One step at a time, so each tap or Delete is easy to follow and undo.)
   */
  eraseTop(x: number, z: number): EditableMap {
    if (this.objectsAt(x, z).length) return this.removeObject(x, z);
    if (this.portalAt(x, z)) return this.removePortal(x, z);
    return this.eraseFloor(x, z);
  }

  /** Changes the size; content outside is dropped, new cells get `fill` as their floor (if given). */
  resize(width: number, height: number, fill: ModelRef | null): EditableMap {
    const w = clamp(Math.round(width), MIN_SIZE, MAX_SIZE);
    const h = clamp(Math.round(height), MIN_SIZE, MAX_SIZE);
    if (w === this.width && h === this.height) return this;
    const inside = (k: string) => {
      const c = parseKey(k);
      return c.x < w && c.z < h;
    };
    const floors = new Map([...this.floors].filter(([k]) => inside(k)));
    if (fill) {
      for (let x = 0; x < w; x++) {
        for (let z = 0; z < h; z++) {
          if (x >= this.width || z >= this.height) floors.set(cellKey(x, z), { pack: fill.pack, model: fill.model, rot: 0 });
        }
      }
    }
    const spawn = { x: Math.min(this.spawn.x, w - 1), z: Math.min(this.spawn.z, h - 1) };
    return new EditableMap(w, h, spawn, floors, new Map([...this.objects].filter(([k]) => inside(k))), new Map([...this.portals].filter(([k]) => inside(k))));
  }

  /** Cells whose floor or objects differ between the two maps (for redrawing only what changed). */
  changedCells(other: EditableMap): Cell[] {
    const keys = new Set<string>();
    for (const [mine, theirs] of [[this.floors, other.floors], [this.objects, other.objects]] as const) {
      for (const [k, v] of mine) if ((theirs as ReadonlyMap<string, unknown>).get(k) !== v) keys.add(k);
      for (const k of (theirs as ReadonlyMap<string, unknown>).keys()) if (!mine.has(k)) keys.add(k);
    }
    return [...keys].map(parseKey);
  }

  /** Problems that would stop the server accepting the map. */
  problems(): string[] {
    const out: string[] = [];
    if (!this.isOpen(this.spawn.x, this.spawn.z)) out.push("The spawn point must be on a floor tile with nothing blocking it.");
    for (const p of this.allPortals()) {
      if (!this.isOpen(p.x, p.z)) out.push(`The portal at ${p.x}, ${p.z} must be on a floor tile with nothing blocking it.`);
      if (!p.label) out.push(`The portal at ${p.x}, ${p.z} needs a label.`);
    }
    return out;
  }

  private updateObject(x: number, z: number, index: number, f: (o: PlacedObject) => PlacedObject): EditableMap {
    const stack = this.objectsAt(x, z);
    if (index < 0 || index >= stack.length) return this;
    return this.withStack(x, z, stack.map((o, i) => (i === index ? f(o) : o)));
  }

  private withStack(x: number, z: number, stack: readonly PlacedObject[]): EditableMap {
    const key = cellKey(x, z);
    return this.with({ objects: stack.length ? withEntry(this.objects, key, stack) : withoutEntry(this.objects, key) });
  }

  private with(changes: Partial<{ spawn: Cell; floors: ReadonlyMap<string, Floor>; objects: ReadonlyMap<string, readonly PlacedObject[]>; portals: ReadonlyMap<string, PortalSpec> }>): EditableMap {
    return new EditableMap(
      this.width, this.height,
      changes.spawn ?? this.spawn,
      changes.floors ?? this.floors,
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
