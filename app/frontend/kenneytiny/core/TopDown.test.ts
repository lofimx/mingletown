import { describe, expect, it } from "vitest";
import { facesLeft, facingAfter, keysToDirection } from "./TopDown";

const keys = (held: string) => ({ up: held.includes("u"), down: held.includes("d"), left: held.includes("l"), right: held.includes("r") });

describe("keysToDirection", () => {
  it("maps screen directions straight onto the grid (south is +z)", () => {
    expect(keysToDirection(keys("u"))).toEqual({ x: 0, z: -1 });
    expect(keysToDirection(keys("d"))).toEqual({ x: 0, z: 1 });
    expect(keysToDirection(keys("l"))).toEqual({ x: -1, z: 0 });
    expect(keysToDirection(keys("ur"))).toEqual({ x: 1, z: -1 });
  });

  it("cancels opposite keys", () => {
    expect(keysToDirection(keys("udlr"))).toEqual({ x: 0, z: 0 });
  });
});

describe("facing", () => {
  it("turns to face left or right when moving sideways", () => {
    expect(facesLeft(facingAfter({ x: -1, z: 0 }, 0))).toBe(true);
    expect(facesLeft(facingAfter({ x: 1, z: 1 }, Math.PI / -2))).toBe(false);
  });

  it("keeps facing the same way when moving straight up or down", () => {
    const left = facingAfter({ x: -1, z: 0 }, 0);
    expect(facesLeft(facingAfter({ x: 0, z: 1 }, left))).toBe(true);
    expect(facesLeft(facingAfter({ x: 0, z: -1 }, 0))).toBe(false);
  });
});
