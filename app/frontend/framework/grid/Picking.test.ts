import { describe, expect, it } from "vitest";
import { nearest } from "./Picking";

const players = [
  { name: "a", position: { x: 0, z: 0 } },
  { name: "b", position: { x: 1, z: 0 } },
];

describe("nearest", () => {
  it("picks the closest candidate within the radius", () => {
    expect(nearest(players, { x: 0.7, z: 0 })?.name).toBe("b");
    expect(nearest(players, { x: 0.2, z: 0.1 })?.name).toBe("a");
  });

  it("returns null when nobody is close enough", () => {
    expect(nearest(players, { x: 5, z: 5 })).toBeNull();
    expect(nearest([], { x: 0, z: 0 })).toBeNull();
  });
});
