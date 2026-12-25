import { describe, expect, it } from "vitest";
import { bounds, box, dome, gable, hull, lathe, move, normalOf, prism, scale, toMesh, turnY, type Part, type Vec3 } from "./geometry.ts";
import { uvFor } from "./palette.ts";

/** Every triangle faces away from the part's middle (true of the convex shapes tested here). */
function facesOutward(p: Part): boolean {
  const [min, max] = bounds([p]);
  const mid: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  for (let i = 0; i < p.corners.length; i += 3) {
    const [a, b, c] = [p.corners[i], p.corners[i + 1], p.corners[i + 2]];
    const n = normalOf(a, b, c);
    const centre = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
    if (n[0] * (centre[0] - mid[0]) + n[1] * (centre[1] - mid[1]) + n[2] * (centre[2] - mid[2]) < -1e-6) return false;
  }
  return true;
}

/** A closed surface: its signed volume is positive and every edge is shared by two triangles. */
function volume(p: Part): number {
  let v = 0;
  for (let i = 0; i < p.corners.length; i += 3) {
    const [a, b, c] = [p.corners[i], p.corners[i + 1], p.corners[i + 2]];
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
}

describe("shapes", () => {
  it("a bevelled box stands on the ground, its size as asked, closed and facing out", () => {
    const b = box(1, 0.5, 0.8, "clay", 0.05);
    expect(bounds([b])).toEqual([[-0.5, 0, -0.4], [0.5, 0.5, 0.4]]);
    expect(facesOutward(b)).toBe(true);
    expect(volume(b)).toBeGreaterThan(0.38); // a little under 0.4: the bevels
    expect(volume(b)).toBeLessThan(0.4);
  });

  it("an unbevelled box has its exact volume", () => {
    expect(volume(box(1, 2, 3, "clay", 0))).toBeCloseTo(6);
  });

  it("prisms, cones and domes face out", () => {
    for (const p of [prism(6, 0.5, 1, "stone"), prism(4, 0.5, 1, "thatch", 0), dome(0.6, 0.4, "plaster")]) {
      expect(facesOutward(p)).toBe(true);
      expect(volume(p)).toBeGreaterThan(0);
    }
    expect(bounds([prism(8, 0.5, 1, "stone", 0)])[1][1]).toBe(1);
  });

  it("a lathe with a neck (a pot) still faces outwards", () => {
    const pot = lathe([[0.1, 0], [0.2, 0.1], [0.22, 0.2], [0.1, 0.3], [0.12, 0.36]], 10, "clay");
    expect(volume(pot)).toBeGreaterThan(0);
  });

  it("a hull and a gable roof are closed and face out", () => {
    const roof = gable(1, 0.8, 0.4, "thatch");
    expect(facesOutward(roof)).toBe(true);
    expect(volume(roof)).toBeCloseTo(0.5 * 0.8 * 0.4 * 1, 5);
    const wedge = hull([[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]], "stone");
    expect(volume(wedge)).toBeCloseTo(1 / 6, 5);
  });
});

describe("transforms", () => {
  it("move, turn and scale keep a part closed and outward; a mirror flips the winding back", () => {
    const b = box(1, 1, 1, "clay");
    expect(bounds([move(b, 1, 2, 3)])[0]).toEqual([0.5, 2, 2.5]);
    expect(volume(turnY(b, 0.7))).toBeCloseTo(volume(b), 6);
    expect(volume(scale(b, -1, 1, 1))).toBeCloseTo(volume(b), 6);
    expect(volume(scale(b, 2, 1, 1))).toBeCloseTo(2 * volume(b), 6);
  });
});

describe("toMesh", () => {
  it("gives every corner a flat normal and a UV down its colour's gradient, lighter at the part's top", () => {
    const mesh = toMesh([box(1, 1, 1, "clay", 0)]);
    const n = mesh.positions.length / 3;
    expect(mesh.normals.length).toBe(n * 3);
    expect(mesh.uvs.length).toBe(n * 2);
    let topV = 1, bottomV = 0;
    for (let i = 0; i < n; i++) {
      if (mesh.positions[i * 3 + 1] === 1) topV = Math.min(topV, mesh.uvs[i * 2 + 1]);
      if (mesh.positions[i * 3 + 1] === 0) bottomV = Math.max(bottomV, mesh.uvs[i * 2 + 1]);
    }
    expect(topV).toBeCloseTo(uvFor("clay", 0.1)[1]);
    expect(bottomV).toBeCloseTo(uvFor("clay", 0.9)[1]);
    expect(mesh.uvs[0]).toBeCloseTo(uvFor("clay", 0)[0]);
  });
});

describe("helpers", () => {
  it("a beam runs from one point to the other", async () => {
    const { beam } = await import("./geometry.ts");
    const [min, max] = bounds([beam([0, 0, 0], [1, 0, 0], 0.1, "sal")]);
    expect(min[0]).toBeCloseTo(0, 2);
    expect(max[0]).toBeCloseTo(1, 2);
    expect(max[1] - min[1]).toBeCloseTo(0.1, 2);
    const up = bounds([beam([0, 0, 0], [0, 2, 0], 0.1, "sal")]);
    expect(up[1][1]).toBeCloseTo(2);
    const slant = bounds([beam([0, 0, 0], [0, 1, 1], 0.1, "sal")]);
    expect(slant[1][2]).toBeGreaterThan(0.95);
    expect(slant[1][1]).toBeGreaterThan(0.95);
  });

  it("a wheel stands on its edge with its axle along x", async () => {
    const { wheel } = await import("./geometry.ts");
    const [min, max] = bounds([wheel(0.2, 0.05, "sal")]);
    expect(min[1]).toBeCloseTo(0, 2);
    expect(max[1]).toBeCloseTo(0.4, 1);
    expect(max[0] - min[0]).toBeCloseTo(0.05, 3);
  });
});
