import { describe, expect, it } from "vitest";
import { byTable, kenneySwatch, remapUvs } from "./remap.ts";
import { ATLAS, swatch, uvWithin } from "./palette.ts";

describe("kenneySwatch", () => {
  it("names the 32 × 128 px swatch a UV lies in", () => {
    expect(kenneySwatch(0.01, 0.01)).toBe("c0r0");
    expect(kenneySwatch(3.5 / 16, 2.5 / 4)).toBe("c3r2");
    expect(kenneySwatch(1, 1)).toBe("c15r3");
  });
});

describe("remapUvs", () => {
  it("moves each vertex to its colour's swatch, keeping its place within the swatch", () => {
    const uvs = [3.25 / 16, 2.75 / 4];
    const [u, v] = remapUvs(uvs, [0, 0.4, 0], () => "saffron");
    const [eu, ev] = uvWithin("saffron", 0.25, 0.75);
    expect(u).toBeCloseTo(eu);
    expect(v).toBeCloseTo(ev);
    const { column, row } = swatch("saffron");
    expect(Math.floor(u * ATLAS.size / ATLAS.swatchWidth)).toBe(column);
    expect(Math.floor(v * ATLAS.size / ATLAS.swatchHeight)).toBe(row);
  });

  it("tells the painter the swatch, the bone that moves the vertex most, and its height", () => {
    const seen: unknown[] = [];
    remapUvs([3.5 / 16, 2.5 / 4], [0.1, 0.3, 0.2], (v) => { seen.push(v); return "clay"; },
      { joints: [0, 2, 0, 0], weights: [0.3, 0.7, 0, 0], names: ["root", "torso", "arm-right"] });
    expect(seen).toEqual([{ swatch: "c3r2", bone: "arm-right", x: 0.1, y: 0.3, z: 0.2 }]);
  });

  it("a rigid part (no skin) reports the bone it hangs from", () => {
    const seen: unknown[] = [];
    remapUvs([0.5 / 16, 0.5 / 4], [0, 0, 0], (v) => { seen.push(v.bone); return "clay"; }, undefined, "head");
    expect(seen).toEqual(["head"]);
  });
});

describe("byTable", () => {
  it("looks a swatch up, and refuses one the table forgot", () => {
    const paint = byTable({ c1r2: "clay" }, "pot");
    expect(paint({ swatch: "c1r2", bone: null, x: 0, y: 0, z: 0 })).toBe("clay");
    expect(() => paint({ swatch: "c9r3", bone: null, x: 0, y: 0, z: 0 })).toThrow("pot: no colour for Kenney swatch c9r3");
  });
});
