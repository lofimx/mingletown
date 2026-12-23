import { describe, expect, it } from "vitest";
import { arrowAt, flight, RANGE, shoots, STUCK_MS } from "./Arrows";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);

describe("shoots", () => {
  it("is the bow, not other weapons or bare hands", () => {
    expect(shoots("bow")).toBe(true);
    expect(shoots("foam_dart")).toBe(true);
    expect(shoots("chainsaw")).toBe(false);
    expect(shoots("sword")).toBe(false);
    expect(shoots(null)).toBe(false);
    expect(shoots(undefined)).toBe(false);
  });
});

describe("flight", () => {
  it("a hit lands on the target, setting off a little way out from the shooter", () => {
    const f = flight({ x: 0, z: 0 }, 0, { x: 4, z: 0 }, true);
    close(f.to.x, 4);
    close(f.to.z, 0);
    expect(f.from.x).toBeGreaterThan(0);
    expect(f.from.x).toBeLessThan(1);
    close(f.from.z, 0);
  });

  it("a miss lands beside the target, a little past it", () => {
    const f = flight({ x: 0, z: 0 }, 0, { x: 4, z: 0 }, false);
    expect(f.to.x).toBeGreaterThan(4);
    expect(Math.abs(f.to.z)).toBeGreaterThan(0.3);
  });

  it("with nobody in reach, it flies RANGE cells the way you face", () => {
    const f = flight({ x: 2, z: 3 }, Math.PI / 2, null, false); // facing +x
    close(f.to.x, 2 + RANGE);
    close(f.to.z, 3);
    const down = flight({ x: 2, z: 3 }, 0, null, false); // facing +z
    close(down.to.x, 2);
    close(down.to.z, 3 + RANGE);
  });

  it("takes longer to fly further, but never no time at all", () => {
    const near = flight({ x: 0, z: 0 }, 0, { x: 0, z: 1 }, true);
    const far = flight({ x: 0, z: 0 }, 0, { x: 0, z: 6 }, true);
    expect(far.ms).toBeGreaterThan(near.ms);
    expect(near.ms).toBeGreaterThan(0);
  });
});

describe("arrowAt", () => {
  const f = flight({ x: 0, z: 0 }, 0, { x: 4, z: 0 }, true);

  it("flies from start to landing, heading along the way, lifted mid-flight", () => {
    const start = arrowAt(f, 0, false)!;
    close(start.x, f.from.x);
    close(start.lift, 0);
    const mid = arrowAt(f, f.ms / 2, false)!;
    close(mid.x, (f.from.x + f.to.x) / 2);
    expect(mid.lift).toBeGreaterThan(0);
    close(mid.heading, Math.PI / 2); // towards +x, as facing counts it
    expect(mid.alpha).toBe(1);
  });

  it("sticks where it lands, fading, then is gone", () => {
    const landed = arrowAt(f, f.ms + STUCK_MS / 2, false)!;
    close(landed.x, 4);
    close(landed.lift, 0);
    expect(landed.alpha).toBeLessThan(1);
    expect(landed.alpha).toBeGreaterThan(0);
    expect(arrowAt(f, f.ms + STUCK_MS, false)).toBeNull();
    expect(arrowAt(f, -1, false)).toBeNull();
  });

  it("with reduced motion, it doesn't fly: it shows where it lands, then is gone", () => {
    const shown = arrowAt(f, 0, true)!;
    close(shown.x, 4);
    close(shown.lift, 0);
    expect(shown.alpha).toBe(1);
    expect(arrowAt(f, f.ms + STUCK_MS, true)).toBeNull();
  });
});
