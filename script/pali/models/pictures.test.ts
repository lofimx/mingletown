import { describe, expect, it } from "vitest";
import { bounds } from "./geometry.ts";
import { PICTURES } from "./pictures.ts";

describe("pictures of everyday words", () => {
  it.each(Object.keys(PICTURES))("%s stands on the ground, and is a sensible size", (key) => {
    const [min, max] = bounds(PICTURES[key]());
    expect(min[1]).toBeCloseTo(0, 6);
    for (const axis of [0, 1, 2] as const) {
      expect(Number.isFinite(max[axis] - min[axis])).toBe(true);
      expect(max[axis] - min[axis]).toBeLessThan(2.1);
    }
  });
});
