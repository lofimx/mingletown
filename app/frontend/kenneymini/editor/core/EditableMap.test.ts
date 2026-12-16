import { describe, expect, it } from "vitest";
import { EditableMap, MAX_STACK } from "./EditableMap";

const concrete = { pack: "skate", model: "floor-concrete" };
const wood = { pack: "shop", model: "floor-wood" };
const wall = { pack: "shop", model: "wall" };
const plant = { pack: "forest", model: "plant" };

function blank(width = 4, height = 4): EditableMap {
  const ground = [];
  for (let x = 0; x < width; x++) for (let z = 0; z < height; z++) ground.push({ ...concrete, x, z, rot: 0 });
  return EditableMap.fromMapData({ width, height, spawn: { x: 0, z: 0 }, ground, objects: [], portals: [] });
}

describe("EditableMap", () => {
  it("round-trips map_data in a stable order", () => {
    const data = {
      version: 1, width: 4, height: 4, spawn: { x: 1, z: 1 },
      ground: [{ ...concrete, x: 0, z: 0, rot: 0 }],
      objects: [{ ...wall, x: 2, z: 1, rot: 1, blocks: true }, { ...plant, x: 2, z: 1, rot: 0, blocks: false }],
      portals: [{ x: 3, z: 3, to: "plaza", label: "Plaza", arrive: { x: 9, z: 9 } }],
    };
    expect(EditableMap.fromMapData(data).toMapData()).toEqual(data);
  });

  it("paints and erases floors, and is unchanged (same object) when nothing changes", () => {
    const m = blank();
    expect(m.paintFloor(1, 1, concrete)).toBe(m);
    const painted = m.paintFloor(1, 1, wood);
    expect(painted.floorAt(1, 1)).toEqual({ ...wood, rot: 0 });
    expect(m.floorAt(1, 1)).toEqual({ ...concrete, rot: 0 }); // immutable
    expect(painted.eraseFloor(1, 1).floorAt(1, 1)).toBeNull();
    expect(m.paintFloor(9, 9, wood)).toBe(m); // out of bounds
  });

  it("flood fills the connected area of the same floor (4-way, objects don't matter)", () => {
    // A wood stripe across x = 2 splits the 5x3 concrete map into left and right halves.
    let m = blank(5, 3);
    for (let z = 0; z < 3; z++) m = m.paintFloor(2, z, wood);
    m = m.addObject(0, 0, wall, true).rotateFloor(1, 1);

    const filled = m.fillFloor(0, 1, plant);
    expect(filled.filled).toBe(6);
    for (const [x, z] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]) expect(filled.map.floorAt(x, z)).toEqual({ ...plant, rot: 0 });
    expect(filled.map.floorAt(2, 1)).toEqual({ ...wood, rot: 0 }); // the border stays
    expect(filled.map.floorAt(3, 1)).toEqual({ ...concrete, rot: 0 }); // the other side isn't connected
    expect(filled.map.objectsAt(0, 0)).toHaveLength(1);
  });

  it("flood fills empty cells too, and does nothing when the area already has that floor", () => {
    const holes = blank(3, 3).eraseFloor(0, 0).eraseFloor(1, 0).eraseFloor(2, 2);
    const filled = holes.fillFloor(1, 0, wood);
    expect(filled.filled).toBe(2);
    expect(filled.map.floorAt(2, 2)).toBeNull(); // not connected to (1, 0)

    const same = blank(3, 3);
    expect(same.fillFloor(1, 1, concrete)).toEqual({ map: same, filled: 0 });
    expect(same.fillFloor(9, 9, wood)).toEqual({ map: same, filled: 0 });
  });

  it("stacks objects up to a limit, and edits them by index", () => {
    let m = blank().addObject(1, 1, wall, true).addObject(1, 1, plant, false);
    expect(m.objectsAt(1, 1).map((o) => o.model)).toEqual(["wall", "plant"]);
    m = m.rotateObject(1, 1, 0).setBlocks(1, 1, 0, false);
    expect(m.objectsAt(1, 1)[0]).toEqual({ ...wall, rot: 1, blocks: false });
    expect(m.removeObject(1, 1).objectsAt(1, 1).map((o) => o.model)).toEqual(["wall"]); // top by default

    let full = blank();
    for (let i = 0; i < MAX_STACK + 2; i++) full = full.addObject(0, 1, plant, false);
    expect(full.objectsAt(0, 1)).toHaveLength(MAX_STACK);
  });

  it("knows which cells are open to stand on", () => {
    const m = blank().addObject(1, 1, wall, true).addObject(2, 2, plant, false).eraseFloor(3, 3);
    expect([m.isOpen(1, 1), m.isOpen(2, 2), m.isOpen(3, 3), m.isOpen(0, 0)]).toEqual([false, true, false, true]);
  });

  it("the eraser takes the top object, then the portal, then the floor", () => {
    let m = blank().addObject(1, 1, wall, true).setPortal(1, 1, { to: "plaza", label: "Plaza", arrive: { x: 1, z: 1 } });
    m = m.eraseTop(1, 1);
    expect(m.objectsAt(1, 1)).toHaveLength(0);
    m = m.eraseTop(1, 1);
    expect(m.portalAt(1, 1)).toBeNull();
    m = m.eraseTop(1, 1);
    expect(m.floorAt(1, 1)).toBeNull();
  });

  it("sets the spawn point and portals", () => {
    const m = blank().setSpawn(2, 3).setPortal(3, 0, { to: "plaza", label: "  To the plaza ", arrive: { x: 5, z: 6 } });
    expect(m.spawn).toEqual({ x: 2, z: 3 });
    expect(m.portalAt(3, 0)).toEqual({ to: "plaza", label: "To the plaza", arrive: { x: 5, z: 6 } });
    expect(m.allPortals()).toEqual([{ x: 3, z: 0, to: "plaza", label: "To the plaza", arrive: { x: 5, z: 6 } }]);
  });

  it("resizes: drops what falls outside, fills new cells, keeps the spawn inside", () => {
    const m = blank(6, 6).addObject(5, 5, wall, true).setSpawn(5, 5);
    const smaller = m.resize(4, 4, null);
    expect([smaller.width, smaller.height]).toEqual([4, 4]);
    expect(smaller.objectsAt(5, 5)).toHaveLength(0);
    expect(smaller.spawn).toEqual({ x: 3, z: 3 });

    const bigger = smaller.resize(5, 4, wood);
    expect(bigger.floorAt(4, 2)).toEqual({ ...wood, rot: 0 });
    expect(bigger.floorAt(1, 1)).toEqual({ ...concrete, rot: 0 });
    expect(m.resize(2, 999, null).width).toBe(4); // clamped
  });

  it("lists only the cells that changed", () => {
    const m = blank();
    const next = m.paintFloor(1, 1, wood).addObject(2, 3, wall, true);
    expect(next.changedCells(m).sort((a, b) => a.x - b.x)).toEqual([{ x: 1, z: 1 }, { x: 2, z: 3 }]);
    expect(m.changedCells(m)).toEqual([]);
  });

  it("reports problems the server would reject", () => {
    const m = blank().addObject(0, 0, wall, true).setPortal(2, 2, { to: "plaza", label: " ", arrive: { x: 0, z: 0 } });
    expect(m.problems()).toEqual([
      "The spawn point must be on a floor tile with nothing blocking it.",
      "The portal at 2, 2 needs a label.",
    ]);
    expect(blank().problems()).toEqual([]);
  });
});
