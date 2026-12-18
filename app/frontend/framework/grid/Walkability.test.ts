import { describe, expect, it } from "vitest";
import { Walkability } from "./Walkability";
import { smallGrid } from "./fixtures";

describe("Walkability", () => {
  const walk = Walkability.fromMap(smallGrid());

  it("allows cells with ground", () => {
    expect(walk.isWalkableCell(0, 0)).toBe(true);
  });

  it("blocks cells with a blocking object", () => {
    expect(walk.isWalkableCell(2, 1)).toBe(false);
  });

  it("allows cells whose objects don't block", () => {
    expect(walk.isWalkableCell(3, 2)).toBe(true);
  });

  it("blocks cells without ground and cells out of bounds", () => {
    expect(walk.isWalkableCell(4, 3)).toBe(false);
    expect(walk.isWalkableCell(-1, 0)).toBe(false);
    expect(walk.isWalkableCell(5, 0)).toBe(false);
  });

  it("checks the whole body, not just its centre", () => {
    expect(walk.canOccupy(1, 1)).toBe(true);
    // Centre is in (1,1) but the body pokes into the wall at (2,1).
    expect(walk.canOccupy(1.4, 1)).toBe(false);
  });
});
