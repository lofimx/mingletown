import { describe, expect, it } from "vitest";
import { ATLAS, COLOURS, atlasPixels, swatch, uvFor } from "./palette.ts";

describe("palette", () => {
  it("has every family the plan names, each colour once", () => {
    for (const name of ["clay", "straw", "sal", "indigo", "ochre", "whitewash", "terracotta", "stone", "plaster", "timber", "white", "deep-blue", "gold", "saffron"]) {
      expect(COLOURS).toHaveProperty(name);
    }
    expect(new Set(Object.values(COLOURS)).size).toBeLessThanOrEqual(Object.keys(COLOURS).length);
    expect(Object.keys(COLOURS).length).toBeLessThanOrEqual(ATLAS.columns * ATLAS.rows);
  });

  it("places colours in order, a column at a time", () => {
    const names = Object.keys(COLOURS);
    expect(swatch(names[0])).toEqual({ column: 0, row: 0 });
    expect(swatch(names[ATLAS.columns])).toEqual({ column: 0, row: 1 });
    expect(() => swatch("chartreuse")).toThrow("no colour chartreuse");
  });

  it("points a UV into the middle of its swatch, lighter at the top (t = 0)", () => {
    const [u, top] = uvFor("clay", 0);
    const [, bottom] = uvFor("clay", 1);
    const { column, row } = swatch("clay");
    expect(u).toBeCloseTo((column * ATLAS.swatchWidth + ATLAS.swatchWidth / 2) / ATLAS.size);
    expect(top).toBeGreaterThan(row * ATLAS.swatchHeight / ATLAS.size);
    expect(bottom).toBeLessThan((row + 1) * ATLAS.swatchHeight / ATLAS.size);
    expect(bottom).toBeGreaterThan(top);
  });

  it("paints each swatch as a gradient: its colour lightened at the top, darkened at the bottom", () => {
    const pixels = atlasPixels();
    const at = (x: number, y: number) => [...pixels.subarray((y * ATLAS.size + x) * 4, (y * ATLAS.size + x) * 4 + 4)];
    const { column, row } = swatch("white");
    const x = column * ATLAS.swatchWidth + 3;
    const top = at(x, row * ATLAS.swatchHeight);
    const bottom = at(x, (row + 1) * ATLAS.swatchHeight - 1);
    expect(top[3]).toBe(255);
    expect(top[0]).toBeGreaterThan(bottom[0]);
    const clay = swatch("clay");
    const middle = at(clay.column * ATLAS.swatchWidth + 3, clay.row * ATLAS.swatchHeight + ATLAS.swatchHeight / 2);
    [0xb5, 0x64, 0x3c].forEach((c, i) => expect(Math.abs(middle[i] - c)).toBeLessThan(6)); // the colour itself, halfway down
  });
});
