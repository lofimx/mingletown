import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EVERY, MODELS, propsIn, tunnelAt, ZONES, zoneAt } from "./Scenery";
import { LENGTH } from "./Track";

const rows = Array.from({ length: LENGTH / EVERY + 1 }, (_, n) => n);

describe("Scenery", () => {
  it("goes from the sewers, through the caves, to the sewers", () => {
    expect([0, 0.25, 0.5, 0.7, 1].map((p) => zoneAt(p).key)).toEqual(["sewers", "crystals", "mushrooms", "lake", "sewers"]);
  });

  it("opens out from one to the next without a step", () => {
    for (let d = 1; d <= LENGTH; d++) {
      expect(Math.abs(tunnelAt(d).radius - tunnelAt(d - 1).radius)).toBeLessThan(0.6);
      expect(Math.abs(tunnelAt(d).drop - tunnelAt(d - 1).drop)).toBeLessThan(0.3);
    }
    expect(tunnelAt(ZONES[1].from * LENGTH).t).toBeCloseTo(0.5);
  });

  it("is the same each time, inside the tunnel, and off the rails", () => {
    for (const n of rows) {
      const props = propsIn(n);
      expect(props).toEqual(propsIn(n));
      for (const p of props) {
        expect(Math.abs(p.side)).toBeGreaterThan(1.5);
        expect(Math.abs(p.side)).toBeLessThan(tunnelAt(n * EVERY).radius);
      }
    }
    expect(rows.flatMap(propsIn).length).toBeGreaterThan(400);
    expect(propsIn(0)).toEqual([]);
  });

  it("only has models there are", () => {
    for (const model of MODELS) expect(existsSync(`public/pali/assets/${model}.glb`), model).toBe(true);
  });
});
