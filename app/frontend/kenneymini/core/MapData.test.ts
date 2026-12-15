import { describe, expect, it } from "vitest";
import { MapData, MapDataError } from "./MapData";
import { smallMap } from "./fixtures";

describe("MapData.parse", () => {
  it("reads size, spawn, ground and objects", () => {
    const map = smallMap();
    expect(map.width).toBe(5);
    expect(map.height).toBe(4);
    expect(map.spawn).toEqual({ x: 1, z: 2 });
    expect(map.ground).toHaveLength(19);
    expect(map.objects.map((o) => [o.model, o.blocks])).toEqual([["wall", true], ["plant", false]]);
  });

  it("treats objects as blocking unless blocks is explicitly false", () => {
    const map = MapData.parse({
      width: 1, height: 1, spawn: { x: 0, z: 0 }, ground: [],
      objects: [{ pack: "dungeon", model: "barrel", x: 0, z: 0 }],
    });
    expect(map.objects[0].blocks).toBe(true);
    expect(map.objects[0].rot).toBe(0);
  });

  it("lists distinct models to load", () => {
    expect(smallMap().modelKeys()).toEqual(["forest/plant", "shop/wall", "skate/floor-concrete"]);
  });

  it.each([
    [null, "map must be an object"],
    [{ width: 2, height: 2, ground: [] }, "spawn must be an object"],
    [{ width: 2.5, height: 2, spawn: { x: 0, z: 0 }, ground: [] }, "width must be an integer"],
    [{ width: 2, height: 2, spawn: { x: 0, z: 0 }, ground: [{ pack: "", model: "floor", x: 0, z: 0 }] }, "ground[0].pack"],
  ])("rejects malformed data %#", (json, message) => {
    expect(() => MapData.parse(json)).toThrow(MapDataError);
    expect(() => MapData.parse(json)).toThrow(message);
  });
});
