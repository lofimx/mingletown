import { describe, expect, it } from "vitest";
import { MapData, MapDataError } from "./MapData";

const base = {
  version: 1, era: "ancient", place: { text: "Jetavana", lang: "pi" }, width: 3, height: 2, spawn: { x: 1, z: 1 },
  ground: [{ model: "ground/grass", x: 0, z: 0, rot: 0 }],
  objects: [{ model: "tree", x: 2, z: 0, rot: 5, blocks: true }, { model: "mat", x: 1, z: 0 , blocks: false}],
  portals: [{ x: 0, z: 1, to: "sineru", label: "Dhamma Sineru · today" }],
};

describe("MapData", () => {
  it("parses a map, with its era and place", () => {
    const map = MapData.parse(base);
    expect(map.era).toBe("ancient");
    expect(map.place).toEqual({ text: "Jetavana", lang: "pi" });
    expect(map.objects[0]).toEqual({ model: "tree", x: 2, z: 0, rot: 1, blocks: true });
    expect(map.objects[1].blocks).toBe(false);
    expect(map.portalAt(0, 1)?.to).toBe("sineru");
    expect(map.portalAt(1, 1)).toBeUndefined();
  });

  it("has no place when the map doesn't name one", () => {
    expect(MapData.parse({ ...base, place: undefined }).place).toBeNull();
  });

  it("lists the models it needs once each", () => {
    expect(MapData.parse(base).modelKeys()).toEqual(["ground/grass", "mat", "tree"]);
  });

  it("refuses an unknown era and malformed placements", () => {
    expect(() => MapData.parse({ ...base, era: "medieval" })).toThrow(MapDataError);
    expect(() => MapData.parse({ ...base, ground: [{ x: 0, z: 0 }] })).toThrow("ground[0].model");
    expect(() => MapData.parse({ ...base, place: { text: "x" } })).toThrow("place.lang");
  });
});
