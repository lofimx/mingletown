import { describe, expect, it } from "vitest";
import { MapData } from "./MapData";
import { PortalWatch } from "./PortalWatch";

const map = MapData.parse({
  width: 4, height: 1, spawn: { x: 0, z: 0 },
  ground: [0, 1, 2, 3].map((x) => ({ pack: "p", model: "floor", x, z: 0 })),
  portals: [{ x: 2, z: 0, to: "meeting-room", label: "Meeting Room" }],
});

describe("MapData portals", () => {
  it("parses portals and finds them by cell", () => {
    expect(map.portals).toEqual([{ x: 2, z: 0, to: "meeting-room", label: "Meeting Room" }]);
    expect(map.portalAt(2, 0)?.to).toBe("meeting-room");
    expect(map.portalAt(1, 0)).toBeUndefined();
  });

  it("treats portals as optional", () => {
    expect(MapData.parse({ width: 1, height: 1, spawn: { x: 0, z: 0 }, ground: [] }).portals).toEqual([]);
  });
});

describe("PortalWatch", () => {
  it("fires when stepping onto a portal cell", () => {
    let watch = PortalWatch.at({ x: 1, z: 0 });
    let portal;
    [watch, portal] = watch.observe({ x: 1.4, z: 0 }, map);
    expect(portal).toBeNull();
    [watch, portal] = watch.observe({ x: 1.6, z: 0 }, map);
    expect(portal?.to).toBe("meeting-room");
  });

  it("doesn't fire for starting on a portal, or for moving within its cell", () => {
    const watch = PortalWatch.at({ x: 2, z: 0 });
    expect(watch.observe({ x: 2.2, z: 0 }, map)[1]).toBeNull();
  });
});
