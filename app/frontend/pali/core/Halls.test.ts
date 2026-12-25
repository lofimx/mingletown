import { describe, expect, it } from "vitest";
import catalogue from "./catalogue.json";
import { hallAt, hallSizes, hallsIn } from "./Halls";

const sizes = { hall: { size: [7, 5] as const, name: "hall" } };
const at = (model: string, x: number, z: number, rot = 0) => ({ model, x, z, rot });

describe("Halls", () => {
  it("finds the cells inside each hall's walls, turned with it", () => {
    expect(hallsIn([at("hall", 4, 6), at("tree", 1, 1)], sizes)).toEqual([{ name: "hall", x: 4, z: 6, x0: 2, z0: 5, x1: 6, z1: 7 }]);
    expect(hallsIn([at("hall", 10, 10, 1)], sizes)).toEqual([{ name: "hall", x: 10, z: 10, x0: 9, z0: 8, x1: 11, z1: 12 }]);
  });

  it("knows which hall you're standing in by the cell under you, and not in its walls or doorway", () => {
    const halls = hallsIn([at("hall", 4, 6)], sizes);
    expect(hallAt(halls, { x: 4.3, z: 6.6 })).toBe(halls[0]);
    expect(hallAt(halls, { x: 2, z: 7 })).toBe(halls[0]);
    expect(hallAt(halls, { x: 4, z: 8 })).toBeUndefined(); // the door
    expect(hallAt(halls, { x: 1, z: 6 })).toBeUndefined();
  });

  it("reads the sizes from the catalogue: the meditation halls, the dining hall with its kitchen, and the office", () => {
    expect(hallSizes(catalogue.models)).toEqual({
      "meditation-hall-ancient": { size: [7, 5], name: "meditation hall" },
      "meditation-hall": { size: [7, 5], name: "meditation hall" },
      "dining-hall": { size: [7, 5], name: "dining hall" },
      office: { size: [5, 5], name: "office" },
    });
  });
});
