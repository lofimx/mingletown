// A small modelling kit for Pali's Kenney-style models (pure): parts made of
// flat-shaded triangles, each painted from one palette colour with a vertical
// gradient (lighter at its top), built from lofts (rings of points stacked up
// y): bevelled boxes, prisms, cones, domes, lathed profiles; and convex
// hulls of a few points for roofs and wedges.
import { uvFor, type Colour } from "./palette.ts";

export type Vec3 = readonly [number, number, number];
type Ring = { readonly y: number; readonly points: readonly (readonly [number, number])[] };

export interface Part {
  /** Flat list of triangle corners (3 per triangle), wound counter-clockwise seen from outside. */
  readonly corners: readonly Vec3[];
  readonly colour: Colour;
  /** How far down the colour's gradient the part's top and bottom are (0: lightest). */
  readonly shade: readonly [number, number];
}

/** A building you can walk into: its body, and its roof (a node of its own, "roof", hidden while you're inside). */
export interface Building {
  readonly body: Part[];
  readonly roof: Part[];
}

/**
 * A ground tile: a body that meets its neighbours without a seam, and loose
 * details lying on it (a node of its own, "scatter", which the client turns
 * differently on every cell, so they don't repeat in a grid).
 */
export interface Ground {
  readonly body: Part[];
  readonly scatter: Part[];
}

export type Model = Part[] | Building | Ground;

/** The nodes of a model beside its body, by name. */
export function nodesOf(model: Model): Readonly<Record<string, Part[]>> {
  if (Array.isArray(model)) return {};
  return "roof" in model ? { roof: model.roof } : { scatter: model.scatter };
}

export const bodyOf = (model: Model): Part[] => Array.isArray(model) ? model : model.body;

/** All a model's parts together. */
export const partsOf = (model: Model): Part[] => [...bodyOf(model), ...Object.values(nodesOf(model)).flat()];

export interface Mesh {
  readonly positions: Float32Array<ArrayBuffer>;
  readonly normals: Float32Array<ArrayBuffer>;
  readonly uvs: Float32Array<ArrayBuffer>;
}

export interface Options {
  readonly shade?: readonly [number, number];
}

const SHADE: readonly [number, number] = [0.1, 0.9];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const centroid = (ps: readonly Vec3[]): Vec3 => {
  const n = ps.length;
  return [ps.reduce((s, p) => s + p[0], 0) / n, ps.reduce((s, p) => s + p[1], 0) / n, ps.reduce((s, p) => s + p[2], 0) / n];
};

export function normalOf(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const n = cross(sub(b, a), sub(c, a));
  const length = Math.hypot(...n) || 1;
  return [n[0] / length, n[1] / length, n[2] / length];
}

function area2(a: Vec3, b: Vec3, c: Vec3): number {
  return Math.hypot(...cross(sub(b, a), sub(c, a)));
}

/** Triangles from a loft: each ring joined to the next, capped at both ends; wound to face away from the loft's axis. */
function loft(rings: readonly Ring[]): Vec3[] {
  const out: Vec3[] = [];
  const at = (r: Ring, i: number): Vec3 => [r.points[i][0], r.y, r.points[i][1]];
  const axis = (r: Ring): Vec3 => {
    const c = centroid(r.points.map((p) => [p[0], 0, p[1]] as Vec3));
    return [c[0], r.y, c[2]];
  };
  const push = (a: Vec3, b: Vec3, c: Vec3, outward: Vec3) => {
    if (area2(a, b, c) < 1e-9) return;
    if (dot(cross(sub(b, a), sub(c, a)), outward) < 0) out.push(a, c, b);
    else out.push(a, b, c);
  };
  for (let k = 0; k + 1 < rings.length; k++) {
    const lo = rings[k], hi = rings[k + 1];
    const n = lo.points.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const quad = [at(lo, i), at(lo, j), at(hi, j), at(hi, i)];
      const mid = centroid(quad);
      const middleAxis = centroid([axis(lo), axis(hi)]);
      const outward: Vec3 = [mid[0] - middleAxis[0], 0, mid[2] - middleAxis[2]];
      const facing: Vec3 = Math.hypot(outward[0], outward[2]) < 1e-6 ? [0, hi.y > lo.y ? 1 : -1, 0] : outward;
      push(quad[0], quad[1], quad[2], facing);
      push(quad[0], quad[2], quad[3], facing);
    }
  }
  const cap = (r: Ring, up: boolean) => {
    const c = axis(r);
    for (let i = 0; i < r.points.length; i++) push(c, at(r, i), at(r, (i + 1) % r.points.length), [0, up ? 1 : -1, 0]);
  };
  cap(rings[0], false);
  cap(rings[rings.length - 1], true);
  return out;
}

const part = (corners: Vec3[], colour: Colour, options: Options = {}): Part => ({ corners, colour, shade: options.shade ?? SHADE });

/** A regular n-gon of radius r (a point at +z first, unless turned by phase). */
function ngon(n: number, r: number, phase = 0): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
}

/** A w × d rectangle with its corners cut by c. */
function chamfered(w: number, d: number, c: number): [number, number][] {
  const x = w / 2, z = d / 2, k = Math.min(c, x, z);
  return [[x - k, z], [x, z - k], [x, -z + k], [x - k, -z], [-x + k, -z], [-x, -z + k], [-x, z - k], [-x + k, z]];
}

/** A box w wide (x), h tall (y), d deep (z), standing on y = 0, its edges bevelled by b (Kenney's soft corners). */
export function box(w: number, h: number, d: number, colour: Colour, b = 0.03, options?: Options): Part {
  const k = Math.min(b, w / 4, h / 4, d / 4);
  if (k <= 0) return part(loft([{ y: 0, points: chamfered(w, d, 0) }, { y: h, points: chamfered(w, d, 0) }]), colour, options);
  return part(loft([
    { y: 0, points: chamfered(w - 2 * k, d - 2 * k, k / 2) },
    { y: k, points: chamfered(w, d, k) },
    { y: h - k, points: chamfered(w, d, k) },
    { y: h, points: chamfered(w - 2 * k, d - 2 * k, k / 2) },
  ]), colour, options);
}

/** An n-sided prism standing on y = 0, radius r at the bottom and top at the top (a cone when top is 0). */
export function prism(n: number, r: number, h: number, colour: Colour, top = r, options?: Options & { phase?: number }): Part {
  const phase = options?.phase ?? Math.PI / n;
  const upper = top <= 0 ? [[0, 0] as [number, number]] : ngon(n, top, phase);
  const rings: Ring[] = [{ y: 0, points: ngon(n, r, phase) }, { y: h, points: top <= 0 ? Array(n).fill(upper[0]) : upper }];
  return part(loft(rings), colour, options);
}

/** A surface of revolution: profile is [radius, y] from the bottom up. */
export function lathe(profile: readonly (readonly [number, number])[], n: number, colour: Colour, options?: Options): Part {
  const rings = profile.map(([r, y]) => ({ y, points: r <= 0 ? Array(n).fill([0, 0]) : ngon(n, r, Math.PI / n) }));
  return part(loft(rings), colour, options);
}

/** A dome of radius r and height h, on y = 0. */
export function dome(r: number, h: number, colour: Colour, n = 10, steps = 4, options?: Options): Part {
  const profile: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([Math.cos(a) * r, Math.sin(a) * h]);
  }
  return lathe(profile, n, colour, options);
}

/** The convex hull of a few points (gift wrapping, fine for the handfuls used here), wound outwards. */
export function hull(points: readonly Vec3[], colour: Colour, options?: Options): Part {
  const c = centroid(points);
  const out: Vec3[] = [];
  const n = points.length;
  const seen = new Set<string>();
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const a = points[i];
    let normal = cross(sub(points[j], a), sub(points[k], a));
    const length = Math.hypot(...normal);
    if (length < 1e-9) continue;
    normal = [normal[0] / length, normal[1] / length, normal[2] / length];
    const on: number[] = [];
    let above = 0, below = 0;
    for (let m = 0; m < n; m++) {
      const s = dot(normal, sub(points[m], a));
      if (s > 1e-7) above++;
      else if (s < -1e-7) below++;
      else on.push(m);
    }
    if (above && below) continue; // not a face of the hull
    const key = on.join(",");
    if (seen.has(key)) continue; // a face with more than three corners, already made
    seen.add(key);
    if (dot(normal, sub(a, c)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
    // The face's corners in order round its middle, counter-clockwise seen from outside, as a fan.
    const face = on.map((m) => points[m]);
    const mid = centroid(face);
    const e1 = sub(face[0], mid);
    const e2 = cross(normal, e1);
    face.sort((p, q) => Math.atan2(dot(sub(p, mid), e2), dot(sub(p, mid), e1)) - Math.atan2(dot(sub(q, mid), e2), dot(sub(q, mid), e1)));
    for (let m = 1; m + 1 < face.length; m++) out.push(face[0], face[m], face[m + 1]);
  }
  return part(out, colour, options);
}

/** A gable roof over w × d (ridge along x), eaves on y = 0, ridge h up. */
export function gable(w: number, d: number, h: number, colour: Colour, options?: Options): Part {
  const x = w / 2, z = d / 2;
  return hull([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, 0], [x, h, 0]], colour, options);
}

/** A hip roof (a pyramid with a ridge) over w × d, ridge length w - d along x. */
export function hipRoof(w: number, d: number, h: number, colour: Colour, options?: Options): Part {
  const x = w / 2, z = d / 2, r = Math.max(0, (w - d) / 2);
  return hull([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-r, h, 0], [r, h, 0.0001]], colour, options);
}

// Transforms (each returns a new part; a mirror flips the winding back outwards).

function mapped(p: Part, f: (v: Vec3) => Vec3, mirror = false): Part {
  const corners = p.corners.map(f);
  if (mirror) for (let i = 0; i < corners.length; i += 3) [corners[i + 1], corners[i + 2]] = [corners[i + 2], corners[i + 1]];
  return { ...p, corners };
}

export const move = (p: Part, x: number, y: number, z: number): Part => mapped(p, (v) => [v[0] + x, v[1] + y, v[2] + z]);

export const scale = (p: Part, x: number, y: number, z: number): Part => mapped(p, (v) => [v[0] * x, v[1] * y, v[2] * z], x * y * z < 0);

export function turnY(p: Part, a: number): Part {
  const c = Math.cos(a), s = Math.sin(a);
  return mapped(p, (v) => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]);
}

export function turnX(p: Part, a: number): Part {
  const c = Math.cos(a), s = Math.sin(a);
  return mapped(p, (v) => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]);
}

export function turnZ(p: Part, a: number): Part {
  const c = Math.cos(a), s = Math.sin(a);
  return mapped(p, (v) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]);
}

export const recolour = (p: Part, colour: Colour): Part => ({ ...p, colour });

/** The parts as one flat-shaded mesh, each part's gradient running from its own top to its bottom. */
export function toMesh(parts: readonly Part[]): Mesh {
  const count = parts.reduce((s, p) => s + p.corners.length, 0);
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
  let i = 0;
  for (const p of parts) {
    const ys = p.corners.map((v) => v[1]);
    const top = Math.max(...ys), bottom = Math.min(...ys), span = top - bottom || 1;
    for (let t = 0; t < p.corners.length; t += 3) {
      const n = normalOf(p.corners[t], p.corners[t + 1], p.corners[t + 2]);
      for (let k = 0; k < 3; k++, i++) {
        const v = p.corners[t + k];
        positions.set(v, i * 3);
        normals.set(n, i * 3);
        const down = (top - v[1]) / span;
        uvs.set(uvFor(p.colour, p.shade[0] + (p.shade[1] - p.shade[0]) * down), i * 2);
      }
    }
  }
  return { positions, normals, uvs };
}

/** The smallest box holding the parts: [min, max]. */
export function bounds(parts: readonly Part[]): [Vec3, Vec3] {
  const all = parts.flatMap((p) => p.corners);
  const min: Vec3 = [Math.min(...all.map((v) => v[0])), Math.min(...all.map((v) => v[1])), Math.min(...all.map((v) => v[2]))];
  const max: Vec3 = [Math.max(...all.map((v) => v[0])), Math.max(...all.map((v) => v[1])), Math.max(...all.map((v) => v[2]))];
  return [min, max];
}

// Helpers for building objects.

/** The parts lifted so the lowest just touches the ground (a leaning beam's corner dips below its end). */
export function standing(parts: Part[]): Part[] {
  const lowest = bounds(parts)[0][1];
  return parts.map((p) => move(p, 0, -lowest, 0));
}

/** n copies of a part round a circle of radius r, each turned to face outwards. */
export function around(n: number, r: number, make: (i: number) => Part, phase = 0): Part[] {
  return Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return move(turnY(make(i), a), Math.sin(a) * r, 0, Math.cos(a) * r);
  });
}

/** A wheel of radius r and width w, standing on its edge, its axle along x, its bottom on y = 0. */
export function wheel(r: number, w: number, colour: Colour, n = 10): Part {
  return move(turnZ(move(prism(n, r, w, colour), 0, -w / 2, 0), Math.PI / 2), 0, r, 0);
}

/** A box centred on (x, z) with its bottom at y. */
export function block(w: number, h: number, d: number, colour: Colour, x = 0, y = 0, z = 0, b = 0.03): Part {
  return move(box(w, h, d, colour, b), x, y, z);
}

/** A beam from a to b, of square section s (posts, rails, ropes). */
export function beam(a: Vec3, b: Vec3, s: number, colour: Colour): Part {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...d);
  // Build it along +y, then tip it over to point along d.
  let p = move(box(s, length, s, colour, Math.min(0.01, s / 4)), 0, 0, 0);
  const pitch = Math.acos(Math.max(-1, Math.min(1, d[1] / length)));
  const yaw = Math.atan2(d[0], d[2]);
  p = turnY(turnX(p, pitch), yaw);
  return move(p, a[0], a[1], a[2]);
}
