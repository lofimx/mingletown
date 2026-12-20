import { describe, expect, it } from "vitest";
import { attackFor, gripFor, HAND, sweepAt } from "./Grips";

describe("gripFor", () => {
  it("each of Kenney Mini's weapons has a grip: where the fist holds it, and how it's turned", () => {
    for (const kind of ["sword", "spear", "bow"]) {
      const g = gripFor(kind);
      expect(g.at).toHaveLength(3);
      expect(Number.isFinite(g.turn) && Number.isFinite(g.tilt)).toBe(true);
    }
  });

  it("the sword and bow stand up in the fist; the spear points forward", () => {
    expect(Math.abs(gripFor("sword").tilt)).toBeLessThan(Math.PI / 4);
    expect(gripFor("bow").tilt).toBe(0);
    expect(gripFor("spear").tilt).toBeGreaterThan(Math.PI / 3);
  });

  it("the bow is held by the middle of its grip", () => {
    expect(gripFor("bow").at[1]).toBeCloseTo(0.24, 2);
  });

  it("weapons it doesn't know are held like a sword", () => {
    expect(gripFor("banana")).toEqual(gripFor("sword"));
  });

  it("the fist is at the end of the arm (its bone's -x)", () => {
    expect(HAND[0]).toBeLessThan(-0.2);
  });
});

describe("attackFor", () => {
  it("swords sweep sideways, spears stab, bows shoot, bare hands punch", () => {
    expect(attackFor("sword")).toBe("sweep");
    expect(attackFor("spear")).toBe("stab");
    expect(attackFor("bow")).toBe("shoot");
    expect(attackFor(null)).toBe("punch");
  });
});

describe("sweepAt", () => {
  it("the arm swings from the right across to the left, fastest in the middle", () => {
    expect(sweepAt(0).yaw).toBeLessThan(-1);
    expect(sweepAt(1).yaw).toBeGreaterThan(1);
    const early = sweepAt(0.1).yaw - sweepAt(0).yaw;
    const middle = sweepAt(0.55).yaw - sweepAt(0.45).yaw;
    expect(middle).toBeGreaterThan(early);
    expect(sweepAt(2)).toEqual(sweepAt(1));
  });

  it("the blade lies flat for the swing, upright at either end", () => {
    expect(sweepAt(0).flat).toBe(0);
    expect(sweepAt(0.5).flat).toBe(1);
    expect(sweepAt(1).flat).toBe(0);
  });
});
