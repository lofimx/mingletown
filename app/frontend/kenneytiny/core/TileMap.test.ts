import { describe, expect, it } from "vitest";
import { TileMap, TileMapError, parseTile, sourceOf } from "./TileMap";

const json = {
  version: 1, width: 3, height: 2, spawn: { x: 1, z: 1 },
  ground: [0, 1, 2].flatMap((x) => [0, 1].map((z) => ({ tile: "town:0", x, z }))),
  objects: [{ tile: "town:16", x: 0, z: 0, blocks: true }, { tile: "town:17", x: 2, z: 1, blocks: false, layer: "flat" }],
  portals: [{ x: 2, z: 0, to: "dungeon", label: "Dungeon", arrive: { x: 7, z: 8 } }],
};

describe("parseTile", () => {
  it("reads <pack>:<index> and finds the tile on its 12-column sheet", () => {
    expect(parseTile("dungeon:85")).toEqual({ pack: "dungeon", index: 85 });
    expect(sourceOf({ pack: "dungeon", index: 85 })).toEqual({ sx: 1 * 16, sy: 7 * 16 });
  });

  it("knows every Tiny pack, and Battle's wider 18-column sheet", () => {
    for (const pack of ["town", "dungeon", "battle", "ski", "farm", "factory", "city"]) expect(parseTile(`${pack}:0`).pack).toBe(pack);
    expect(parseTile("battle:197")).toEqual({ pack: "battle", index: 197 });
    expect(sourceOf({ pack: "battle", index: 19 })).toEqual({ sx: 1 * 16, sy: 1 * 16 });
    expect(() => parseTile("battle:198")).toThrow(TileMapError);
  });

  it.each(["town", "town:", "town:-1", "town:132", "space:3", "town:1.5", 7])("rejects %j", (ref) => {
    expect(() => parseTile(ref as string)).toThrow(TileMapError);
  });
});

describe("TileMap", () => {
  const map = TileMap.parse(json);

  it("parses size, spawn, ground and objects (with their tiles)", () => {
    expect([map.width, map.height, map.spawn]).toEqual([3, 2, { x: 1, z: 1 }]);
    expect(map.ground).toHaveLength(6);
    expect(map.objects[0]).toEqual({ tile: { pack: "town", index: 16 }, x: 0, z: 0, blocks: true, layer: "standing" }); // no layer: standing
    expect(map.objects[1].layer).toBe("flat");
  });

  it("lists the packs it draws from", () => {
    expect(map.packs()).toEqual(["town"]);
  });

  it("finds portals by cell", () => {
    expect(map.portalAt(2, 0)?.label).toBe("Dungeon");
    expect(map.portalAt(1, 0)).toBeUndefined();
  });

  it("treats objects and portals as optional", () => {
    const bare = TileMap.parse({ ...json, objects: undefined, portals: undefined });
    expect([bare.objects, bare.portals]).toEqual([[], []]);
  });

  it.each([
    [null, "not an object"],
    [{ ...json, width: 0 }, "width"],
    [{ ...json, spawn: { x: 1 } }, "spawn"],
    [{ ...json, ground: [{ tile: "town:0", x: 9, z: 0 }] }, "outside"],
    [{ ...json, objects: [{ tile: "nope", x: 0, z: 0, blocks: true }] }, "tile"],
    [{ ...json, objects: [{ tile: "town:16", x: 0, z: 0, blocks: true, layer: "sky" }] }, "layer"],
    [{ ...json, portals: [{ x: 0, z: 0, to: "", label: "x" }] }, "portal"],
  ])("rejects malformed data %#", (bad, message) => {
    expect(() => TileMap.parse(bad)).toThrow(TileMapError);
    expect(() => TileMap.parse(bad)).toThrow(message);
  });
});
