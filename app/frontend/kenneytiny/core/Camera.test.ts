import { describe, expect, it } from "vitest";
import { Camera, MAX_ZOOM, MIN_ZOOM, defaultZoom } from "./Camera";

// A 20 x 10 cell map at zoom 2: tiles are 32 device px, the map 640 x 320.
const map = { width: 20, height: 10 };

describe("Camera", () => {
  it("centres on the focus when the map is bigger than the view", () => {
    const cam = Camera.of({ width: 320, height: 160 }, map, 2, { x: 10, z: 5 });
    // Cell (10,5)'s centre is at (10.5 * 32, 5.5 * 32) = (336, 176) on the map.
    expect([cam.originX, cam.originY]).toEqual([160 - 336, 80 - 176]);
  });

  it("stops at the map's edges", () => {
    const cam = Camera.of({ width: 320, height: 160 }, map, 2, { x: 0, z: 0 });
    expect([cam.originX, cam.originY]).toEqual([0, 0]);
    const far = Camera.of({ width: 320, height: 160 }, map, 2, { x: 19, z: 9 });
    expect([far.originX, far.originY]).toEqual([320 - 640, 160 - 320]);
  });

  it("centres the whole map when it fits in the view", () => {
    const cam = Camera.of({ width: 1000, height: 400 }, map, 2, { x: 0, z: 0 });
    expect([cam.originX, cam.originY]).toEqual([180, 40]);
  });

  it("snaps to whole device pixels, so tiles stay crisp", () => {
    const cam = Camera.of({ width: 321, height: 161 }, map, 2, { x: 10.37, z: 5.11 });
    expect(Number.isInteger(cam.originX) && Number.isInteger(cam.originY)).toBe(true);
  });

  it("converts between grid positions and screen pixels", () => {
    const cam = Camera.of({ width: 320, height: 160 }, map, 2, { x: 10, z: 5 });
    const screen = cam.toScreen({ x: 3, z: 4 });
    expect(cam.toGrid(screen.x, screen.y)).toEqual({ x: 3, z: 4 });
    expect(cam.tilePx).toBe(32);
  });
});

describe("zoom", () => {
  it("starts bigger on wide screens", () => {
    expect(defaultZoom(375)).toBe(2);
    expect(defaultZoom(1280)).toBe(3);
  });

  it("is a whole number within limits", () => {
    expect(Camera.clampZoom(MAX_ZOOM + 3)).toBe(MAX_ZOOM);
    expect(Camera.clampZoom(MIN_ZOOM - 1)).toBe(MIN_ZOOM);
    expect(Camera.clampZoom(3.6)).toBe(4);
  });
});
