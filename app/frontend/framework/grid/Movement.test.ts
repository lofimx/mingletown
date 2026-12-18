import { describe, expect, it } from "vitest";
import { MAX_FRAME, advance, angleDelta, facingFor, step, towards } from "./Movement";
import { Walkability } from "./Walkability";
import { smallGrid } from "./fixtures";

describe("step", () => {
  const walk = Walkability.fromMap(smallGrid());

  it("moves at the given speed along the normalised direction", () => {
    const pos = step({ x: 1, z: 2 }, { x: 0, z: -10 }, 0.1, walk, 2);
    expect(pos.x).toBeCloseTo(1);
    expect(pos.z).toBeCloseTo(1.8);
  });

  it("stays put with no direction", () => {
    expect(step({ x: 1, z: 2 }, { x: 0, z: 0 }, 0.1, walk)).toEqual({ x: 1, z: 2 });
  });

  it("stops at a wall", () => {
    // Moving +x from (1,1) towards the wall at (2,1).
    expect(step({ x: 1.2, z: 1 }, { x: 1, z: 0 }, 0.1, walk, 2)).toEqual({ x: 1.2, z: 1 });
  });

  it("slides along a wall when moving diagonally into it", () => {
    const pos = step({ x: 1.2, z: 1 }, { x: 1, z: 1 }, 0.1, walk, 2);
    expect(pos.x).toBeCloseTo(1.2);
    expect(pos.z).toBeGreaterThan(1);
  });
});

describe("facingFor", () => {
  it("faces +z at 0 and +x at PI/2", () => {
    expect(facingFor({ x: 0, z: 1 })).toBeCloseTo(0);
    expect(facingFor({ x: 1, z: 0 })).toBeCloseTo(Math.PI / 2);
  });
});

describe("towards", () => {
  it("points at the target until arrival", () => {
    expect(towards({ x: 0, z: 0 }, { x: 2, z: 0 })).toEqual({ x: 2, z: 0 });
    expect(towards({ x: 1.99, z: 0 }, { x: 2, z: 0 })).toBeNull();
  });
});

describe("angleDelta", () => {
  it("takes the short way round", () => {
    expect(angleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    expect(angleDelta(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
  });
});

describe("advance", () => {
  const walk = Walkability.fromMap(smallGrid());

  it("covers the full distance even when a frame is long", () => {
    const pos = advance({ x: 0, z: 3 }, { x: 0, z: -1 }, 0.5, walk, 2);
    expect(pos.z).toBeCloseTo(2); // 0.5 s at 2 cells/s
  });

  it("never passes through a wall on a long frame", () => {
    // (0,1) -> +x towards the wall at (2,1): a single 0.5 s step would jump past it.
    const pos = advance({ x: 0.5, z: 1 }, { x: 1, z: 0 }, 0.5, walk, 3);
    expect(Math.round(pos.x + 0.25)).toBeLessThan(2);
  });

  it("caps very long frames (e.g. after a background tab) at MAX_FRAME", () => {
    const pos = advance({ x: 0, z: 3 }, { x: 0, z: -1 }, 30, walk, 1);
    expect(3 - pos.z).toBeCloseTo(MAX_FRAME);
  });
});
