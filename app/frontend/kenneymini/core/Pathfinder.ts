import type { Vec2 } from "./types";
import type { Walkability } from "./Walkability";

const SQRT2 = Math.SQRT2;
const LOS_STEP = 0.1; // cells; well under the body's width, so no wall corner slips between samples
const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

/**
 * Click-to-move paths on the walkability grid.
 *
 * A* over cells with 8-directional moves (no cutting wall corners), then
 * string-pulled so the walker heads straight for the furthest waypoint it can
 * reach without its body touching a blocked cell. Returns waypoints to walk
 * through (not including `from`), ending at the target cell's centre or, when
 * the target is blocked or unreachable, at the closest cell you can reach.
 * An empty path means "already there" or "nowhere to go".
 */
export function findPath(walk: Walkability, from: Vec2, to: Vec2): Vec2[] {
  const start = cellAt(from);
  if (!walk.isWalkableCell(start.x, start.z)) return [];
  const goal = nearestWalkable(walk, cellAt(to), start);
  if (!goal) return [];
  const cells = aStar(walk, start, goal);
  if (cells.length === 0) return [];
  return smooth(walk, from, cells);
}

/** True if a body can move in a straight line from a to b (sampled with canOccupy). */
export function clearLine(walk: Walkability, a: Vec2, b: Vec2): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / LOS_STEP));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!walk.canOccupy(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

function cellAt(p: Vec2): Vec2 {
  return { x: Math.round(p.x), z: Math.round(p.z) };
}

/** The walkable cell nearest the clicked one (itself if walkable); ties go to the one nearer the walker. */
function nearestWalkable(walk: Walkability, target: Vec2, start: Vec2): Vec2 | null {
  if (walk.isWalkableCell(target.x, target.z)) return target;
  const maxRing = 32;
  for (let r = 1; r <= maxRing; r++) {
    let best: Vec2 | null = null;
    let bestScore = Infinity;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; // this ring only
        const c = { x: target.x + dx, z: target.z + dz };
        if (!walk.isWalkableCell(c.x, c.z)) continue;
        const score = Math.hypot(dx, dz) * 1000 + Math.hypot(c.x - start.x, c.z - start.z);
        if (score < bestScore) [best, bestScore] = [c, score];
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * A* from start to goal. If the goal can't be reached, returns the path to the
 * explored cell closest to it (then cheapest to reach). Includes the start cell.
 */
function aStar(walk: Walkability, start: Vec2, goal: Vec2): Vec2[] {
  const k = (x: number, z: number) => `${x},${z}`;
  const g = new Map<string, number>([[k(start.x, start.z), 0]]);
  const parent = new Map<string, string>();
  const cellOf = new Map<string, Vec2>([[k(start.x, start.z), start]]);
  const closed = new Set<string>();
  const open = new MinHeap<string>();
  open.push(k(start.x, start.z), octile(start, goal));

  let bestKey = k(start.x, start.z);
  let bestH = octile(start, goal);
  let bestG = 0;

  while (open.size > 0) {
    const current = open.pop()!;
    if (closed.has(current)) continue;
    closed.add(current);
    const c = cellOf.get(current)!;
    const cg = g.get(current)!;
    const h = octile(c, goal);
    if (h < bestH || (h === bestH && cg < bestG)) [bestKey, bestH, bestG] = [current, h, cg];
    if (c.x === goal.x && c.z === goal.z) break;

    for (const [dx, dz] of NEIGHBOURS) {
      const nx = c.x + dx;
      const nz = c.z + dz;
      if (!walk.isWalkableCell(nx, nz)) continue;
      const diagonal = dx !== 0 && dz !== 0;
      if (diagonal && !(walk.isWalkableCell(c.x + dx, c.z) && walk.isWalkableCell(c.x, c.z + dz))) continue; // no corner cutting
      const nk = k(nx, nz);
      if (closed.has(nk)) continue;
      const ng = cg + (diagonal ? SQRT2 : 1);
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        parent.set(nk, current);
        const n = { x: nx, z: nz };
        cellOf.set(nk, n);
        open.push(nk, ng + octile(n, goal));
      }
    }
  }

  const path: Vec2[] = [];
  for (let at: string | undefined = bestKey; at !== undefined; at = parent.get(at)) path.push(cellOf.get(at)!);
  return path.reverse();
}

function octile(a: Vec2, b: Vec2): number {
  const dx = Math.abs(a.x - b.x);
  const dz = Math.abs(a.z - b.z);
  return Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz);
}

/** String-pulling: from each anchor, jump to the furthest cell centre in clear line of sight. */
function smooth(walk: Walkability, from: Vec2, cells: readonly Vec2[]): Vec2[] {
  const waypoints: Vec2[] = [];
  let anchor = from;
  let i = 0; // cells[i] is the last one we're known to be able to reach
  while (i < cells.length - 1) {
    let next = i + 1;
    for (let j = cells.length - 1; j > i + 1; j--) {
      if (clearLine(walk, anchor, cells[j])) {
        next = j;
        break;
      }
    }
    waypoints.push(cells[next]);
    anchor = cells[next];
    i = next;
  }
  // Already in the goal cell: settle on its centre (nothing to do if you're on it).
  if (cells.length === 1 && (from.x !== cells[0].x || from.z !== cells[0].z)) waypoints.push(cells[0]);
  return waypoints;
}

/** A small binary min-heap of items by priority. */
class MinHeap<T> {
  private readonly items: { item: T; priority: number }[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: T, priority: number): void {
    const a = this.items;
    a.push({ item, priority });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].priority <= a[i].priority) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }

  pop(): T | undefined {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0].item;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].priority < a[m].priority) m = l;
        if (r < a.length && a[r].priority < a[m].priority) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}
