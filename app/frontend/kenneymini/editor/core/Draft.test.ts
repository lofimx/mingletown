import { describe, expect, it } from "vitest";
import { Draft } from "../../../framework/editor/Draft";
import { EditableMap } from "./EditableMap";
import { Palette } from "./Palette";
import { describeCell } from "./CellDescription";

const map = EditableMap.fromMapData({
  width: 4, height: 4, spawn: { x: 0, z: 0 },
  ground: [{ pack: "shop", model: "floor-wood", x: 0, z: 0, rot: 0 }, { pack: "shop", model: "floor-wood", x: 1, z: 0, rot: 0 }],
  objects: [{ pack: "shop", model: "wall", x: 1, z: 0, rot: 0, blocks: true }, { pack: "forest", model: "plant", x: 1, z: 0, rot: 0, blocks: false }],
  portals: [{ x: 0, z: 0, to: "plaza", label: "Plaza", arrive: { x: 1, z: 1 } }],
});
const settings = { name: "Garden", videoMode: "room" as const, capacity: null };

describe("Draft", () => {
  it("keeps its identity when nothing changes (so History ignores it)", () => {
    const d = new Draft(map, settings);
    expect(d.withMap(map)).toBe(d);
    expect(d.withSettings({ ...settings })).toBe(d);
    expect(d.withSettings({ ...settings, capacity: 5 }).settings.capacity).toBe(5);
  });

  it("builds the save request", () => {
    const req = new Draft(map, settings).toRequest();
    expect(req.map).toEqual({ name: "Garden", video_mode: "room", capacity: "" });
    expect(req.map_data.width).toBe(4);
  });
});

describe("describeCell", () => {
  const palette = new Palette([
    { pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false },
    { pack: "shop", model: "wall", label: "Wall", kind: "object", blocks: true },
    { pack: "forest", model: "plant", label: "Plant", kind: "object", blocks: false },
  ]);
  const names = (slug: string) => (slug === "plaza" ? "Plaza" : slug);

  it("lists the floor, the stack, a portal and the spawn point", () => {
    expect(describeCell(map, palette, 1, 0, names)).toBe("1, 0: Floor wood (Shop); Wall (Shop), blocks walking; Plant (Forest)");
    expect(describeCell(map, palette, 0, 0, names)).toBe("0, 0: Floor wood (Shop); portal to Plaza; spawn point");
    expect(describeCell(map, palette, 3, 3, names)).toBe("3, 3: no floor");
    expect(describeCell(map, palette, 9, 0, names)).toBe("9, 0: outside the map");
  });
});
