import { describe, expect, it } from "vitest";
import { Units } from "./Units";

describe("Units", () => {
  const units = new Units(-64, 128);

  it("counts cells from the top-left, with whole numbers in a cell's middle (as the server does)", () => {
    expect(units.cell(-32, 96)).toEqual({ x: 0, z: 0 });
    expect(units.cell(96, 0)).toEqual({ x: 2, z: 1.5 });
    expect(units.mapUnits({ x: 2, z: 1.5 })).toEqual({ x: 96, y: 0 });
  });

  it("turns Doom's angles into facings that walk along (sin f, cos f) in cells, and back", () => {
    for (const [angle, dx, dz] of [[0, 1, 0], [Math.PI / 2, 0, -1], [Math.PI, -1, 0], [-Math.PI / 2, 0, 1]]) {
      const f = Units.facing(angle);
      expect(Math.sin(f)).toBeCloseTo(dx);
      expect(Math.cos(f)).toBeCloseTo(dz);
      expect(Math.cos(Units.angle(f))).toBeCloseTo(Math.cos(angle));
      expect(Math.sin(Units.angle(f))).toBeCloseTo(Math.sin(angle));
    }
  });
});
