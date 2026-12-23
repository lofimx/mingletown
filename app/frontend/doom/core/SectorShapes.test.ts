import { describe, expect, it } from "vitest";
import { Level } from "./Level";
import { SectorShapes, sectorLoops } from "./SectorShapes";
import { mapLumps, twoRooms } from "./TestLevels";

const areaOf = (tris: Float32Array) => {
  let sum = 0;
  for (let t = 0; t < tris.length; t += 6) {
    sum += Math.abs((tris[t + 2] - tris[t]) * (tris[t + 5] - tris[t + 1]) - (tris[t + 4] - tris[t]) * (tris[t + 3] - tris[t + 1])) / 2;
  }
  return sum;
};

describe("SectorShapes", () => {
  it("traces each sector's outline and fills it with triangles", () => {
    const level = Level.parse(twoRooms());
    expect(sectorLoops(level, 0)).toHaveLength(1);
    expect(sectorLoops(level, 0)[0]).toHaveLength(4);
    const shapes = new SectorShapes(level);
    expect(areaOf(shapes.triangles[0])).toBe(256 * 256);
    expect(areaOf(shapes.triangles[1])).toBe(256 * 256);
  });

  it("knows which sector a point is in", () => {
    const shapes = new SectorShapes(Level.parse(twoRooms()));
    expect(shapes.sectorAt(100, 100)).toBe(0);
    expect(shapes.sectorAt(300, 200)).toBe(1);
    expect(shapes.sectorAt(600, 100)).toBe(-1);
  });

  it("leaves holes where another sector sits inside (a pillar's sector in a room)", () => {
    // A 256 room (sector 0) with a 64 box (sector 1) in the middle.
    const level = Level.parse(mapLumps({
      vertexes: [[0, 0], [0, 256], [256, 256], [256, 0], [96, 96], [160, 96], [160, 160], [96, 160]],
      sectors: [{}, { floor: 32 }],
      lines: [[0, 1, 0, -1], [1, 2, 0, -1], [2, 3, 0, -1], [3, 0, 0, -1], [4, 5, 0, 1], [5, 6, 0, 1], [6, 7, 0, 1], [7, 4, 0, 1]],
    }));
    const shapes = new SectorShapes(level);
    expect(areaOf(shapes.triangles[0])).toBe(256 * 256 - 64 * 64);
    expect(areaOf(shapes.triangles[1])).toBe(64 * 64);
    expect(shapes.sectorAt(128, 128)).toBe(1);
    expect(shapes.sectorAt(20, 20)).toBe(0);
  });
});
