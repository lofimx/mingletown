import { describe, expect, it } from "vitest";
import { facingFor } from "./Movement";
import { facesLeftAfter } from "./Facing";

describe("facesLeftAfter", () => {
  it("follows left and right, and keeps the last one while facing straight up or down", () => {
    expect(facesLeftAfter(false, facingFor({ x: -1, z: 0 }))).toBe(true);
    expect(facesLeftAfter(true, facingFor({ x: 1, z: 1 }))).toBe(false);
    expect(facesLeftAfter(true, facingFor({ x: 0, z: 1 }))).toBe(true);
    expect(facesLeftAfter(false, facingFor({ x: 0, z: -1 }))).toBe(false);
  });
});
