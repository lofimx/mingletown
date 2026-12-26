import { describe, expect, it } from "vitest";
import { fitted } from "./Framing";

const half = Math.tan((30 * Math.PI) / 360);

describe("framing something whole", () => {
  it("someone tall fits top to toe, and their middle is in the middle", () => {
    const { distance, middle } = fitted({ x: 0.5, y: 1, z: 0.2 }, 1, 30, false);
    expect(middle).toBe(0.5);
    expect((distance - 0.1) * half * 2).toBeGreaterThan(1);
  });

  it("in a narrow picture, someone wide is seen from further away", () => {
    const size = { x: 2, y: 1, z: 1 };
    expect(fitted(size, 0.5, 30, false).distance).toBeGreaterThan(fitted(size, 2, 30, false).distance);
    expect((fitted(size, 0.5, 30, false).distance - 0.5) * half * 0.5 * 2).toBeGreaterThan(2);
  });

  it("something long that turns has room for its corners", () => {
    const size = { x: 0.2, y: 0.2, z: 2 };
    expect(fitted(size, 1, 30, true).distance).toBeGreaterThan(fitted(size, 1, 30, false).distance);
  });
});
