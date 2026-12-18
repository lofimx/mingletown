import { describe, expect, it } from "vitest";
import { glide } from "./Glide";

describe("glide", () => {
  it("moves part of the way towards the target each frame", () => {
    const next = glide({ x: 0, z: 0 }, { x: 1, z: 0 }, 1 / 60);
    expect(next.x).toBeGreaterThan(0);
    expect(next.x).toBeLessThan(1);
  });

  it("arrives instead of creeping forever", () => {
    expect(glide({ x: 0.999, z: 2 }, { x: 1, z: 2 }, 1 / 60)).toEqual({ x: 1, z: 2 });
  });

  it("jumps straight there when the target is far (a portal, or a long pause)", () => {
    expect(glide({ x: 0, z: 0 }, { x: 9, z: 0 }, 1 / 60)).toEqual({ x: 9, z: 0 });
  });

  it("never overshoots on a slow frame", () => {
    expect(glide({ x: 0, z: 0 }, { x: 1, z: 0 }, 2)).toEqual({ x: 1, z: 0 });
  });
});
