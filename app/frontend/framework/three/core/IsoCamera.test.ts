import { describe, expect, it } from "vitest";
import { MAX_ZOOM, MIN_ZOOM, followStep, frustum, zoomedBy, zoomedByFactor } from "./IsoCamera";

describe("frustum", () => {
  it("shows viewHeight world units vertically at zoom 1, widened by the aspect", () => {
    expect(frustum(800, 400, 1, 9)).toEqual({ left: -9, right: 9, top: 4.5, bottom: -4.5 });
  });

  it("shows less when zoomed in", () => {
    expect(frustum(400, 400, 2, 9)).toEqual({ left: -2.25, right: 2.25, top: 2.25, bottom: -2.25 });
  });

  it("treats an empty viewport as square rather than dividing by zero", () => {
    const f = frustum(0, 0, 1, 9);
    expect(f.top).toBe(4.5);
    expect(f.right).toBe(4.5);
  });
});

describe("zoom", () => {
  it("steps by a quarter per wheel notch", () => {
    expect(zoomedBy(1, 1)).toBe(1.25);
    expect(zoomedBy(1, -1)).toBe(0.8);
  });

  it("stays within its limits", () => {
    expect(zoomedBy(2.9, 3)).toBe(MAX_ZOOM);
    expect(zoomedBy(0.6, -5)).toBe(MIN_ZOOM);
    expect(zoomedByFactor(1, 100)).toBe(MAX_ZOOM);
    expect(zoomedByFactor(1, 0.01)).toBe(MIN_ZOOM);
  });

  it("scales continuously for a pinch", () => {
    expect(zoomedByFactor(1, 1.5)).toBe(1.5);
  });
});

describe("followStep", () => {
  it("snaps straight to the target", () => {
    expect(followStep({ x: 0, z: 0 }, { x: 4, z: -2 }, 0, 6, true)).toEqual({ x: 4, z: -2 });
  });

  it("closes part of the gap each frame, by rate times dt", () => {
    const next = followStep({ x: 0, z: 0 }, { x: 10, z: 0 }, 0.05, 6, false);
    expect(next.x).toBeCloseTo(3);
    expect(next.z).toBe(0);
  });

  it("never overshoots on a slow frame", () => {
    expect(followStep({ x: 0, z: 0 }, { x: 10, z: 10 }, 2, 6, false)).toEqual({ x: 10, z: 10 });
  });

  it("stays put with no time passed", () => {
    expect(followStep({ x: 1, z: 1 }, { x: 10, z: 10 }, 0, 6, false)).toEqual({ x: 1, z: 1 });
  });
});
