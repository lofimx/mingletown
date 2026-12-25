import { describe, expect, it } from "vitest";
import { keysToWorldDirection } from "./ScreenDirection";

const none = { up: false, down: false, left: false, right: false };

describe("keysToWorldDirection", () => {
  it("maps screen up to world (-1,-1) for the isometric camera", () => {
    expect(keysToWorldDirection({ ...none, up: true })).toEqual({ x: -1, z: -1 });
  });

  it("maps screen right to world (1,-1)", () => {
    expect(keysToWorldDirection({ ...none, right: true })).toEqual({ x: 1, z: -1 });
  });

  it("cancels opposite keys", () => {
    const d = keysToWorldDirection({ up: true, down: true, left: true, right: true });
    expect(Math.hypot(d.x, d.z)).toBe(0);
  });
});
