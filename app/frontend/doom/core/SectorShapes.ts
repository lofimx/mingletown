import { ShapeUtils, Vector2 } from "three";
import type { Level } from "./Level";

type Point = readonly [number, number];

export function insidePolygon(x: number, y: number, loop: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A point just inside a loop's first edge (on its right), to test containment without touching shared vertexes. */
function probe(loop: readonly Point[]): Point {
  const [x0, y0] = loop[0];
  const [x1, y1] = loop[1];
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  return [mx + ((y1 - y0) / len) * 0.25, my - ((x1 - x0) / len) * 0.25];
}

/**
 * A sector's outlines, from the lines around it: each line runs with its
 * front sector on its right, so walking edges end to end traces closed
 * loops. Lines with the same sector on both sides are left out.
 */
export function sectorLoops(level: Level, sector: number): Point[][] {
  const edges: [number, number][] = [];
  for (const line of level.lines) {
    const front = level.frontSector(line);
    const back = level.backSector(line);
    if (front === back) continue;
    if (front === sector) edges.push([line.from, line.to]);
    if (back === sector) edges.push([line.to, line.from]);
  }
  const used = new Array(edges.length).fill(false);
  const loops: Point[][] = [];
  for (let start = 0; start < edges.length; start++) {
    if (used[start]) continue;
    used[start] = true;
    const loop = [edges[start][0]];
    let at = edges[start][1];
    let closed = false;
    for (let guard = 0; guard < edges.length; guard++) {
      if (at === loop[0]) {
        closed = true;
        break;
      }
      loop.push(at);
      const next = edges.findIndex((e, i) => !used[i] && e[0] === at);
      if (next < 0) break;
      used[next] = true;
      at = edges[next][1];
    }
    if (closed && loop.length >= 3) loops.push(loop.map((v) => [level.vertexes[v].x, level.vertexes[v].y] as Point));
  }
  return loops;
}

/**
 * Every sector's floor as triangles in map units ([x0, y0, x1, y1, x2, y2] per
 * triangle), and which sector a point is in. Loops nested an odd number of
 * times inside another of the same sector are holes in it.
 */
export class SectorShapes {
  readonly triangles: Float32Array[];
  private readonly grid = new Map<string, [number, number][]>();
  private static readonly CELL = 128;

  constructor(level: Level) {
    this.triangles = level.sectors.map((_, s) => triangulate(sectorLoops(level, s)));
    this.triangles.forEach((tris, s) => {
      for (let t = 0; t < tris.length; t += 6) {
        const xs = [tris[t], tris[t + 2], tris[t + 4]];
        const ys = [tris[t + 1], tris[t + 3], tris[t + 5]];
        for (let gx = Math.floor(Math.min(...xs) / SectorShapes.CELL); gx <= Math.floor(Math.max(...xs) / SectorShapes.CELL); gx++) {
          for (let gy = Math.floor(Math.min(...ys) / SectorShapes.CELL); gy <= Math.floor(Math.max(...ys) / SectorShapes.CELL); gy++) {
            const key = `${gx},${gy}`;
            const list = this.grid.get(key) ?? [];
            list.push([s, t]);
            this.grid.set(key, list);
          }
        }
      }
    });
  }

  /** The sector at (x, y), or -1 outside every sector. */
  sectorAt(x: number, y: number): number {
    const list = this.grid.get(`${Math.floor(x / SectorShapes.CELL)},${Math.floor(y / SectorShapes.CELL)}`) ?? [];
    for (const [s, t] of list) {
      const tri = this.triangles[s];
      if (inTriangle(x, y, tri[t], tri[t + 1], tri[t + 2], tri[t + 3], tri[t + 4], tri[t + 5])) return s;
    }
    return -1;
  }
}

function inTriangle(px: number, py: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

function triangulate(loops: Point[][]): Float32Array {
  const depth = loops.map((loop) => {
    const [px, py] = probe(loop);
    return loops.filter((other) => other !== loop && insidePolygon(px, py, other)).length;
  });
  const out: number[] = [];
  loops.forEach((outer, i) => {
    if (depth[i] % 2 === 1) return;
    const holes = loops.filter((hole, j) => depth[j] === depth[i] + 1 && insidePolygon(...probe(hole), outer));
    const contour = outer.map(([x, y]) => new Vector2(x, y));
    const holePoints = holes.map((h) => h.map(([x, y]) => new Vector2(x, y)));
    const all = [...contour, ...holePoints.flat()];
    for (const face of ShapeUtils.triangulateShape(contour, holePoints)) {
      for (const index of face) out.push(all[index].x, all[index].y);
    }
  });
  return new Float32Array(out);
}
