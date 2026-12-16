import { describe, expect, it } from "vitest";
import { cellsBetween } from "./Brush";

describe("cellsBetween", () => {
  it("is just the cell when start and end match", () => {
    expect(cellsBetween({ x: 2, z: 2 }, { x: 2, z: 2 })).toEqual([{ x: 2, z: 2 }]);
  });

  it("fills straight and diagonal strokes without gaps, in order", () => {
    expect(cellsBetween({ x: 0, z: 0 }, { x: 3, z: 0 })).toEqual([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }]);
    expect(cellsBetween({ x: 2, z: 2 }, { x: 0, z: 0 })).toEqual([{ x: 2, z: 2 }, { x: 1, z: 1 }, { x: 0, z: 0 }]);
    const steep = cellsBetween({ x: 0, z: 0 }, { x: 2, z: 5 });
    expect(steep).toHaveLength(6);
    for (let i = 1; i < steep.length; i++) {
      expect(Math.max(Math.abs(steep[i].x - steep[i - 1].x), Math.abs(steep[i].z - steep[i - 1].z))).toBe(1);
    }
  });
});
