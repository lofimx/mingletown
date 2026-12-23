import type { Level, Line } from "./Level";

/** Doors opened by using their face: [speed (units a tic), stays open]. Keyed doors open for anyone here. */
const DOORS: ReadonlyMap<number, { speed: number; stays: boolean }> = new Map([
  [1, { speed: 2, stays: false }], [26, { speed: 2, stays: false }], [27, { speed: 2, stays: false }], [28, { speed: 2, stays: false }],
  [31, { speed: 2, stays: true }], [32, { speed: 2, stays: true }], [33, { speed: 2, stays: true }], [34, { speed: 2, stays: true }],
  [117, { speed: 8, stays: false }], [118, { speed: 8, stays: true }],
]);
/** Lifts that lower the tagged sectors, wait and come back: used (62) or walked over (88). */
const USED_LIFTS = new Set([62]);
const WALKED_LIFTS = new Set([88]);
const LIFT_SPEED = 4;
export const DOOR_WAIT = 150; // tics (35 a second)
export const LIFT_WAIT = 105;
const USE_RANGE = 64;

type Motion = "opening" | "waiting" | "closing" | "lowering" | "rising";

interface Mover {
  readonly sector: number;
  readonly kind: "door" | "lift";
  state: Motion;
  readonly speed: number;
  readonly stays: boolean;
  /** Where it heads: the open ceiling (doors) or the lowest floor (lifts); and where it rests. */
  readonly target: number;
  readonly rest: number;
  wait: number;
}

/** Where a segment from p to q crosses a line, as the fraction along p→q, or null. */
export function crossing(px: number, py: number, qx: number, qy: number, ax: number, ay: number, bx: number, by: number): number | null {
  const rx = qx - px, ry = qy - py, sx = bx - ax, sy = by - ay;
  const denom = rx * sy - ry * sx;
  if (denom === 0) return null;
  const t = ((ax - px) * sy - (ay - py) * sx) / denom;
  const u = ((ax - px) * ry - (ay - py) * rx) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/** Which side of a line a point is on: true for the front (right of from→to). */
export function onFront(level: Level, line: Line, x: number, y: number): boolean {
  const a = level.vertexes[line.from];
  const b = level.vertexes[line.to];
  return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) <= 0;
}

/**
 * The map's moving sectors (pure; each browser runs its own, as nothing
 * here is shared): doors you open by using them, and lifts. Holds every
 * sector's current floor and ceiling heights, and steps them a tic at a time.
 */
export class Specials {
  readonly floor: Float64Array;
  readonly ceiling: Float64Array;
  private readonly movers = new Map<number, Mover>();
  /** Sectors whose heights changed in the last tic (to redraw them). */
  readonly changed = new Set<number>();
  private readonly neighbours: Set<number>[];

  constructor(private readonly level: Level) {
    this.floor = Float64Array.from(level.sectors, (s) => s.floor);
    this.ceiling = Float64Array.from(level.sectors, (s) => s.ceiling);
    this.neighbours = level.sectors.map(() => new Set<number>());
    for (const line of level.lines) {
      const f = level.frontSector(line);
      const b = level.backSector(line);
      if (b < 0 || f === b) continue;
      this.neighbours[f].add(b);
      this.neighbours[b].add(f);
    }
  }

  /** Sectors that can move: doors (behind door lines) and lifts (tagged by lift lines). */
  movable(): Set<number> {
    const sectors = new Set<number>();
    for (const line of this.level.lines) {
      if (DOORS.has(line.special)) {
        const back = this.level.backSector(line);
        if (back >= 0) sectors.add(back);
      } else if ((USED_LIFTS.has(line.special) || WALKED_LIFTS.has(line.special)) && line.tag !== 0) {
        this.level.sectors.forEach((s, i) => { if (s.tag === line.tag) sectors.add(i); });
      }
    }
    return sectors;
  }

  isMoving(sector: number): boolean {
    return this.movers.has(sector);
  }

  /**
   * Uses whatever is in front of (x, y) facing +angle+ (radians, anticlockwise
   * from east), within Doom's use range: the nearest line along that way that
   * does something, unless a wall is in the way. True if something started.
   */
  use(x: number, y: number, angle: number, canUse: (line: Line) => boolean = () => true): boolean {
    const qx = x + Math.cos(angle) * USE_RANGE;
    const qy = y + Math.sin(angle) * USE_RANGE;
    const hits = this.level.lines.flatMap((line) => {
      const a = this.level.vertexes[line.from];
      const b = this.level.vertexes[line.to];
      const t = crossing(x, y, qx, qy, a.x, a.y, b.x, b.y);
      return t === null ? [] : [{ line, t }];
    }).sort((p, q) => p.t - q.t);
    for (const { line } of hits) {
      if ((DOORS.has(line.special) || USED_LIFTS.has(line.special)) && onFront(this.level, line, x, y) && canUse(line)) return this.activate(line);
      const back = this.level.backSector(line);
      if (back < 0) return false;
      const front = this.level.frontSector(line);
      if (Math.min(this.ceiling[front], this.ceiling[back]) - Math.max(this.floor[front], this.floor[back]) <= 0) return false;
    }
    return false;
  }

  /** Walking from (px, py) to (qx, qy): sets off lifts whose lines it crosses. */
  walked(px: number, py: number, qx: number, qy: number): void {
    for (const line of this.level.lines) {
      if (!WALKED_LIFTS.has(line.special)) continue;
      const a = this.level.vertexes[line.from];
      const b = this.level.vertexes[line.to];
      if (crossing(px, py, qx, qy, a.x, a.y, b.x, b.y) !== null) this.activate(line);
    }
  }

  /** One tic (1/35 s): moves every door and lift. */
  tick(blocked: (sector: number) => boolean = () => false): void {
    this.changed.clear();
    for (const [sector, m] of this.movers) {
      const heights = m.kind === "door" ? this.ceiling : this.floor;
      const before = heights[sector];
      switch (m.state) {
        case "opening":
          heights[sector] = Math.min(m.target, before + m.speed);
          if (heights[sector] === m.target) {
            if (m.stays) this.movers.delete(sector);
            else [m.state, m.wait] = ["waiting", DOOR_WAIT];
          }
          break;
        case "lowering":
          heights[sector] = Math.max(m.target, before - m.speed);
          if (heights[sector] === m.target) [m.state, m.wait] = ["waiting", LIFT_WAIT];
          break;
        case "waiting":
          if (--m.wait <= 0) m.state = m.kind === "door" ? "closing" : "rising";
          break;
        case "closing":
          if (blocked(sector)) {
            m.state = "opening"; // someone's in the way: open again, as Doom does
            break;
          }
          heights[sector] = Math.max(m.rest, before - m.speed);
          if (heights[sector] === m.rest) this.movers.delete(sector);
          break;
        case "rising":
          heights[sector] = Math.min(m.rest, before + m.speed);
          if (heights[sector] === m.rest) this.movers.delete(sector);
          break;
      }
      if (heights[sector] !== before) this.changed.add(sector);
    }
  }

  private activate(line: Line): boolean {
    if (DOORS.has(line.special)) {
      const sector = this.level.backSector(line);
      if (sector < 0) return false;
      const existing = this.movers.get(sector);
      if (existing?.kind === "door") {
        // Using a waiting door closes it; a closing one opens again.
        if (existing.state === "waiting") existing.state = "closing";
        else if (existing.state === "closing") existing.state = "opening";
        return true;
      }
      const lowest = Math.min(...[...this.neighbours[sector]].map((n) => this.ceiling[n]));
      const { speed, stays } = DOORS.get(line.special)!;
      this.movers.set(sector, { sector, kind: "door", state: "opening", speed, stays, target: lowest - 4, rest: this.floor[sector], wait: 0 });
      return true;
    }
    let started = false;
    this.level.sectors.forEach((s, sector) => {
      if (s.tag !== line.tag || line.tag === 0 || this.movers.has(sector)) return;
      const lowest = Math.min(this.floor[sector], ...[...this.neighbours[sector]].map((n) => this.floor[n]));
      this.movers.set(sector, { sector, kind: "lift", state: "lowering", speed: LIFT_SPEED, stays: false, target: lowest, rest: this.floor[sector], wait: 0 });
      started = true;
    });
    return started;
  }
}
