import { describe, expect, it } from "vitest";
import { pointedAt } from "./Pointing";

const body = (who: string, x: number, y: number, height: number) => ({ who, seen: { feet: [x, y] as const, top: [x, y - height] as const } });

describe("pointing at people", () => {
  it("anywhere on a body will do, not only its feet", () => {
    expect(pointedAt([body("Pompon", 100, 200, 80)], 105, 130)).toBe("Pompon");
    expect(pointedAt([body("Pompon", 100, 200, 80)], 200, 160)).toBeNull();
  });

  it("someone tiny is still big enough for a finger", () => {
    expect(pointedAt([body("Noisette", 100, 200, 12)], 125, 215)).toBe("Noisette");
  });

  it("of two people close together, the nearer", () => {
    expect(pointedAt([body("Pompon", 100, 200, 80), body("Biscotte", 150, 200, 80)], 132, 160)).toBe("Biscotte");
  });
});
