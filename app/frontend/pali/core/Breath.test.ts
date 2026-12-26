import { describe, expect, it } from "vitest";
import { Breath, parseBreath } from "./Breath";

const SPEC = { every: 4, warn: 2, radius: 1.5, range: 8 };
const DRAGON = { x: 0, z: 0 };

/** Steps until the ground glows, with you at +you+. */
function marked(you: { x: number; z: number }) {
  let breath = Breath.of(SPEC);
  for (let t = 0; t < 10; t += 0.1) {
    const next = breath.step(DRAGON, you, 0.1, true);
    breath = next.breath;
    if (next.marked) return breath;
  }
  return null;
}

/** Then until it lands, with you at +you+. */
function landing(breath: Breath, you: { x: number; z: number }) {
  for (let t = 0; t < 10; t += 0.1) {
    const next = breath.step(DRAGON, you, 0.1, true);
    breath = next.breath;
    if (next.landed) return next.landed;
  }
  return null;
}

describe("a dragon's fire", () => {
  it("glows where you stand, then lands there: standing still, it hits", () => {
    const breath = marked({ x: 3, z: 0 })!;
    expect(breath.mark).toEqual({ x: 3, z: 0 });
    expect(landing(breath, { x: 3, z: 0 })).toBe("hit");
  });

  it("misses whoever steps out of the circle; there's time to walk that far", () => {
    expect(landing(marked({ x: 3, z: 0 })!, { x: 4.6, z: 0 })).toBe("missed");
  });

  it("doesn't reach across the cave, or come from a dragon who's asleep", () => {
    expect(marked({ x: 9, z: 0 })).toBeNull();
    let breath = Breath.of(SPEC);
    for (let i = 0; i < 100; i++) breath = breath.step(DRAGON, { x: 2, z: 0 }, 0.1, false).breath;
    expect(breath.mark).toBeNull();
  });

  it("reads the server's numbers, or nothing", () => {
    expect(parseBreath(SPEC)).toEqual(SPEC);
    expect(parseBreath(undefined)).toBeNull();
    expect(parseBreath({ every: 4 })).toBeNull();
  });
});
