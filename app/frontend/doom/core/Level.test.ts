import { describe, expect, it } from "vitest";
import { Level } from "./Level";
import { mapLumps, twoRooms } from "./TestLevels";

describe("Level", () => {
  it("reads vertexes, sectors, sides, lines and things", () => {
    const level = Level.parse(twoRooms(24));
    expect(level.vertexes).toHaveLength(6);
    expect(level.sectors.map((s) => s.floor)).toEqual([0, 24]);
    expect(level.lines).toHaveLength(7);
    const joint = level.lines[6];
    expect([level.frontSector(joint), level.backSector(joint)]).toEqual([0, 1]);
    expect(level.backSector(level.lines[0])).toBe(-1);
    expect(level.sides[level.lines[0].front].middle).toBe("WALL");
    expect(level.things[0]).toMatchObject({ x: 128, y: 128, type: 1 });
    expect(level.bounds()).toEqual({ minX: 0, maxX: 512, minY: 0, maxY: 256 });
  });

  it("refuses references to things that aren't there", () => {
    const lumps = mapLumps({ vertexes: [[0, 0]], sectors: [{}], lines: [[0, 5, 0, -1]] });
    expect(() => Level.parse(lumps)).toThrow("vertex that isn't there");
    const noSectors = twoRooms();
    noSectors.delete("SECTORS");
    expect(() => Level.parse(noSectors)).toThrow("no SECTORS");
  });
});
