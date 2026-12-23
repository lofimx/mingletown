import { describe, expect, it } from "vitest";
import { describeCell } from "./CellDescription";
import { EditableTiles, MAX_STACK } from "./EditableTiles";
import { TilePalette, type Catalogue } from "./TilePalette";

const catalogue: Catalogue = {
  packs: [
    { key: "town", name: "Town", columns: 12, rows: 11, ground: [0, 1, 25], walkable: [4, 17], flat: [17], overhead: [4],
      uses: { 83: "sign", 107: "small" }, names: { 0: "Grass", 25: "Dirt", 4: "Tree top", 16: "Green tree", 17: "Sprouts", 83: "Signpost" } },
    { key: "dungeon", name: "Dungeon", columns: 12, rows: 11, ground: [48], walkable: [], flat: [], overhead: [], names: { 48: "Stone floor" } },
  ],
  stamps: [{ id: "town/big-tree", pack: "town", name: "Big green tree", layer: "objects", rows: [["town:4"], ["town:16"]] }],
};
const palette = new TilePalette(catalogue);

const map = EditableTiles.fromMapData({
  version: 1, width: 4, height: 3, spawn: { x: 0, z: 0 },
  ground: [{ x: 0, z: 0, tile: "town:0" }, { x: 1, z: 0, tile: "town:0" }, { x: 2, z: 0, tile: "town:25" }],
  objects: [{ x: 1, z: 0, tile: "town:16", blocks: true, layer: "standing" }],
  portals: [{ x: 0, z: 0, to: "dungeon", label: "Dungeon", arrive: { x: 1, z: 1 } }],
});

describe("EditableTiles", () => {
  it("round-trips map_data in a stable order", () => {
    expect(EditableTiles.fromMapData(map.toMapData()).toMapData()).toEqual(map.toMapData());
    expect((map.toMapData().ground as unknown[])[0]).toEqual({ x: 0, z: 0, tile: "town:0" });
  });

  it("returns itself when an edit changes nothing (History compares by reference)", () => {
    expect(map.paintGround(0, 0, "town:0")).toBe(map);
    expect(map.paintGround(9, 9, "town:1")).toBe(map);
    expect(map.setSpawn(0, 0)).toBe(map);
    expect(map.removePortal(3, 2)).toBe(map);
  });

  it("paints, erases (top object, then portal, then ground) and knows where you can stand", () => {
    expect(map.isOpen(1, 0)).toBe(false);
    const erased = map.eraseTop(1, 0);
    expect(erased.objectsAt(1, 0)).toEqual([]);
    expect(erased.isOpen(1, 0)).toBe(true);
    expect(map.eraseTop(0, 0).portalAt(0, 0)).toBeNull();
    expect(map.eraseTop(0, 0).eraseTop(0, 0).groundAt(0, 0)).toBeNull();
  });

  it("fills the connected area of the same ground", () => {
    const { map: filled, filled: count } = map.fillGround(0, 0, "dungeon:48");
    expect(count).toBe(2);
    expect([filled.groundAt(0, 0), filled.groundAt(1, 0), filled.groundAt(2, 0)]).toEqual(["dungeon:48", "dungeon:48", "town:25"]);
    // Cells with no ground are an area too.
    expect(map.fillGround(3, 2, "town:1").filled).toBe(9);
  });

  it("stacks objects up to the limit, without piling copies of the same tile", () => {
    expect(map.addObject(1, 0, "town:16", true, "standing")).toBe(map);
    let m = map;
    for (let i = 0; i < MAX_STACK + 2; i++) m = m.addObject(3, 2, `town:${100 + i}`, false, "standing");
    expect(m.objectsAt(3, 2)).toHaveLength(MAX_STACK);
    expect(m.setBlocks(3, 2, 0, true).objectsAt(3, 2)[0].blocks).toBe(true);
    expect(m.removeObject(3, 2, 0).objectsAt(3, 2)[0].tile).toBe("town:101");
  });

  it("keeps each object's layer, and lets it change", () => {
    const flat = map.addObject(3, 2, "town:17", false, "flat");
    expect(flat.objectsAt(3, 2)[0]).toEqual({ tile: "town:17", blocks: false, layer: "flat" });
    expect((flat.toMapData().objects as unknown[]).at(-1)).toEqual({ x: 3, z: 2, tile: "town:17", blocks: false, layer: "flat" });
    expect(flat.setLayer(3, 2, 0, "flat")).toBe(flat);
    expect(flat.setLayer(3, 2, 0, "overhead").objectsAt(3, 2)[0].layer).toBe("overhead");
    expect(EditableTiles.fromMapData({ width: 4, height: 4, objects: [{ x: 0, z: 0, tile: "town:16" }] }).objectsAt(0, 0)[0].layer).toBe("standing");
  });

  it("places stamps from the top-left, leaving off what falls outside", () => {
    const stamp = catalogue.stamps[0];
    const placed = map.stamp(3, 1, stamp, (t) => palette.defaults(t));
    expect(placed.objectsAt(3, 1)).toEqual([{ tile: "town:4", blocks: false, layer: "overhead" }]); // a tree top you walk behind
    expect(placed.objectsAt(3, 2)).toEqual([{ tile: "town:16", blocks: true, layer: "standing" }]);
    const always = () => ({ blocks: true, layer: "standing" as const });
    expect(map.stamp(3, 2, stamp, always).objectsAt(3, 2)).toEqual([{ tile: "town:4", blocks: true, layer: "standing" }]);
    const ground = map.stamp(2, 1, { layer: "ground", rows: [["town:1", null, "town:1"]] }, always);
    expect([ground.groundAt(2, 1), ground.groundAt(3, 1)]).toEqual(["town:1", null]);
  });

  it("resizes, dropping what's outside and filling new cells", () => {
    const bigger = map.resize(5, 4, "town:1");
    expect([bigger.width, bigger.height, bigger.groundAt(4, 3), bigger.groundAt(3, 2)]).toEqual([5, 4, "town:1", null]);
    const smaller = map.setSpawn(3, 2).resize(4, 1, null);
    expect(smaller.height).toBe(4); // the minimum size
    expect(map.resize(2, 2, null).width).toBe(4);
  });

  it("lists problems the server would reject", () => {
    expect(map.problems()).toEqual([]);
    expect(map.setSpawn(3, 2).problems()).toEqual(["The spawn point must be on ground with nothing blocking it."]);
    expect(map.setPortal(1, 0, { to: "x", label: " ", arrive: { x: 0, z: 0 } }).problems()).toEqual([
      "The portal at 1, 0 must be on ground with nothing blocking it.",
      "The portal at 1, 0 needs a label.",
    ]);
  });
});

describe("signs", () => {
  it("the palette knows which tiles are signs", () => {
    expect(palette.isSign("town:83")).toBe(true);
    expect(palette.isSign("town:107")).toBe(false);
    expect(palette.isSign("dungeon:48")).toBe(false);
  });

  it("a sign's text and switch survive the round trip, and unchanged text is no change", () => {
    const signed = map.addObject(1, 1, "town:83", true, "standing").setSign(1, 1, 0, { text: "Hi", dynamic: true });
    expect(signed.objectsAt(1, 1)[0].sign).toEqual({ text: "Hi", dynamic: true });
    expect(signed.setSign(1, 1, 0, { text: "Hi", dynamic: true })).toBe(signed);
    const again = EditableTiles.fromMapData(signed.toMapData());
    expect(again.objectsAt(1, 1)[0].sign).toEqual({ text: "Hi", dynamic: true });
    expect(EditableTiles.fromMapData(map.addObject(1, 1, "town:16", true, "standing").toMapData()).objectsAt(1, 1)[0]).not.toHaveProperty("sign");
    const linked = signed.setSign(1, 1, 0, { text: "Hi", dynamic: true, link: { label: "Choose a world", path: "/worlds" } });
    expect(linked).not.toBe(signed);
    expect(EditableTiles.fromMapData(linked.toMapData()).objectsAt(1, 1)[0].sign).toEqual({ text: "Hi", dynamic: true, link: { label: "Choose a world", path: "/worlds" } });
  });
});

describe("TilePalette", () => {
  it("names every tile, named or not, and knows its layer and default blocking", () => {
    expect(palette.nameOf("town:0")).toBe("Grass");
    expect(palette.nameOf("town:57")).toBe("Town tile 57");
    expect([palette.isGround("town:25"), palette.isGround("town:16")]).toEqual([true, false]);
    expect([palette.blocksByDefault("town:16"), palette.blocksByDefault("town:17")]).toEqual([true, false]);
    // Layers: overhead and flat as catalogued; ground tiles placed as objects lie flat; the rest stand.
    expect(["town:4", "town:17", "town:0", "town:16"].map((t) => palette.layerByDefault(t))).toEqual(["overhead", "flat", "flat", "standing"]);
    expect(palette.defaults("town:4")).toEqual({ blocks: false, layer: "overhead" });
  });

  it("lays out a whole sheet so any tile can be picked", () => {
    const sheet = palette.sheet("town");
    expect(sheet).toHaveLength(132);
    expect(sheet[25]).toEqual({ kind: "tile", tile: "town:25", name: "Dirt", ground: true });
  });

  it("searches named tiles and stamps, stamps first, in one pack or all", () => {
    expect(palette.search("tree").map((b) => b.name)).toEqual(["Big green tree", "Tree top", "Green tree"]);
    expect(palette.search("floor").map((b) => b.name)).toEqual(["Stone floor"]);
    expect(palette.search("floor", "town")).toEqual([]);
    expect(palette.search("", "dungeon").map((b) => b.name)).toEqual(["Stone floor"]);
  });
});

describe("describeCell", () => {
  it("says what's on a cell", () => {
    expect(describeCell(map, palette, 1, 0, (s) => s)).toBe("1, 0: Grass; Green tree, blocks walking");
    const decorated = map.addObject(1, 0, "town:17", false, "flat").addObject(1, 0, "town:4", false, "overhead");
    expect(describeCell(decorated, palette, 1, 0, (s) => s)).toBe("1, 0: Grass; Green tree, blocks walking; Sprouts, under people; Tree top, over people");
    expect(describeCell(map, palette, 0, 0, () => "The Dungeon")).toBe("0, 0: Grass; portal to The Dungeon; spawn point");
    expect(describeCell(map, palette, 3, 2, (s) => s)).toBe("3, 2: no ground");
    expect(describeCell(map, palette, 9, 9, (s) => s)).toBe("9, 9: outside the map");
  });
});
