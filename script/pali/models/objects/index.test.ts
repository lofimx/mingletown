import { describe, expect, it } from "vitest";
import catalogue from "../../../../app/frontend/pali/core/catalogue.json";
import { ANIMALS } from "../animals.ts";
import { HERDS } from "../creatures.ts";
import { bodyOf, bounds, nodesOf, normalOf, partsOf, type Part, type Vec3 } from "../geometry.ts";
import { GENERATED, REPAINTED, UNDRAWN } from "./index.ts";

const keys = Object.keys(catalogue.models);

describe("the object models", () => {
  it("cover the catalogue exactly: every model drawn is built one way, and nothing else is built", () => {
    const built = [...Object.keys(GENERATED), ...Object.keys(REPAINTED)];
    expect(new Set(built).size).toBe(built.length);
    expect(built.sort()).toEqual(keys.filter((k) => !UNDRAWN.has(k) && !k.startsWith("animals/")).sort());
  });

  it("animals in the catalogue are built as animals (rigged, with their clips)", () => {
    for (const key of keys.filter((k) => k.startsWith("animals/"))) expect([...Object.keys(ANIMALS), ...Object.keys(HERDS)]).toContain(key.slice("animals/".length));
  });

  it.each(Object.keys(GENERATED))("%s stands on its cell (ground tiles lie just below it, with a little on top)", (key) => {
    const [min, max] = bounds(partsOf(GENERATED[key]()));
    if (key.startsWith("ground/")) {
      expect(max[1]).toBeLessThan(0.1);
      expect(min[1]).toBeGreaterThanOrEqual(-0.1);
    } else {
      expect(min[1]).toBeGreaterThanOrEqual(-0.001);
    }
  });

  it("give every hall you walk into (catalogue: hall) a roof of its own, to hide while you're inside", () => {
    const halls = Object.entries(catalogue.models).filter(([, m]) => "hall" in m).map(([k]) => k);
    expect(halls.length).toBeGreaterThan(0);
    for (const key of halls) {
      const made = GENERATED[key]();
      expect(nodesOf(made).roof.length).toBeGreaterThan(0);
    }
  });
});

describe("ground tiles meet without a seam", () => {
  const tiles = Object.keys(GENERATED).filter((k) => k.startsWith("ground/"));

  /** How much of the cell is flat and level at each height, seen from above. */
  function levels(parts: readonly Part[]): Map<number, number> {
    const areas = new Map<number, number>();
    for (const { corners } of parts) for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = corners.slice(i, i + 3);
      if (normalOf(a, b, c)[1] < 0.999) continue;
      const y = Math.round(a[1] * 1000) / 1000;
      areas.set(y, (areas.get(y) ?? 0) + Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2);
    }
    return areas;
  }

  /** What touches one edge of the cell: the points there, as height and place along it. */
  const edge = (parts: readonly Part[], axis: 0 | 2, side: number) =>
    [...new Set(parts.flatMap((p) => p.corners).filter((v: Vec3) => Math.abs(v[axis] - side) < 1e-6).map((v) => `${v[1].toFixed(3)} ${v[2 - axis].toFixed(3)}`))].sort();

  it.each(tiles)("%s: its slab is flat right up to the edges (a bevel would draw a line round every cell)", (key) => {
    expect(Math.max(...levels(bodyOf(GENERATED[key]()).slice(0, 1)).values())).toBeCloseTo(1, 6);
  });

  it.each(tiles)("%s: opposite edges match, so a pattern carries on into the next cell", (key) => {
    const body = bodyOf(GENERATED[key]());
    for (const axis of [0, 2] as const) expect(edge(body, axis, 0.5)).toEqual(edge(body, axis, -0.5));
  });

  it.each(tiles)("%s: the slab's sides stop short of its top (touching it, they'd show between two tiles)", (key) => {
    const { corners } = bodyOf(GENERATED[key]())[0];
    const top = Math.max(...corners.map((v) => v[1]));
    for (const [x, y, z] of corners) if (y > top - 0.005) expect([Math.abs(x), Math.abs(z)]).toEqual([0.5, 0.5]);
  });

  it.each(tiles)("%s: no upright face lies on the edge (it would show through between two tiles)", (key) => {
    for (const { corners } of bodyOf(GENERATED[key]())) for (let i = 0; i < corners.length; i += 3) {
      const face = corners.slice(i, i + 3);
      for (const axis of [0, 2] as const) for (const side of [0.5, -0.5]) expect(face.every((v) => Math.abs(v[axis] - side) < 1e-6)).toBe(false);
    }
  });

  it.each(tiles)("%s: loose details stay on their cell whichever way they're turned", (key) => {
    for (const p of nodesOf(GENERATED[key]()).scatter ?? []) for (const [x, , z] of p.corners) expect(Math.hypot(x, z)).toBeLessThan(0.5);
  });
});
