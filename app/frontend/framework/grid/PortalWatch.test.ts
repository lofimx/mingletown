import { describe, expect, it } from "vitest";
import { PortalWatch } from "./PortalWatch";

// A one-row map with a portal on (2,0).
const map = { portalAt: (x: number, z: number) => (x === 2 && z === 0 ? { to: "meeting-room" } : undefined) };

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
