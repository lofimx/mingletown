import { describe, expect, it } from "vitest";
import { facingFor } from "./Movement";
import { facedCell, inReach, pickUsable } from "./ActionTarget";

const east = facingFor({ x: 1, z: 0 });
const north = facingFor({ x: 0, z: -1 });
const chest = { x: 3, z: 2, kind: "chest" };
const barrel = { x: 2, z: 3, kind: "barrel" };
const sign = { x: 1, z: 2, kind: "sign" };

describe("facedCell", () => {
  it("is the neighbouring cell in the direction you face", () => {
    expect(facedCell({ x: 2, z: 2 }, east)).toEqual({ x: 3, z: 2 });
    expect(facedCell({ x: 2.3, z: 1.8 }, north)).toEqual({ x: 2, z: 1 });
  });
});

describe("pickUsable", () => {
  it("prefers what you face", () => {
    expect(pickUsable({ x: 2, z: 2 }, east, [barrel, sign, chest])).toBe(chest);
  });

  it("otherwise takes what's on your cell, then the nearest of the four neighbours", () => {
    expect(pickUsable({ x: 2, z: 2 }, north, [sign, { x: 2, z: 2, kind: "small" }])?.kind).toBe("small");
    expect(pickUsable({ x: 2, z: 2.3 }, north, [sign, barrel])).toBe(barrel);
  });

  it("ignores diagonals and anything further away", () => {
    expect(pickUsable({ x: 2, z: 2 }, north, [{ x: 3, z: 3, kind: "chest" }, { x: 4, z: 2, kind: "chest" }])).toBeNull();
  });
});

describe("inReach", () => {
  it("is within one cell of where you stand, by row and column", () => {
    expect(inReach({ x: 2.4, z: 2 }, chest)).toBe(true);
    expect(inReach({ x: 1.4, z: 2 }, chest)).toBe(false);
    expect(inReach({ x: 2, z: 1 }, chest)).toBe(false); // diagonal
  });

  it("a shop also reaches two cells in a straight line: across its counter (as Framework::Reach)", () => {
    const shop = { x: 3, z: 2, kind: "shop" };
    expect(inReach({ x: 3, z: 4 }, shop)).toBe(true);
    expect(inReach({ x: 5, z: 2 }, shop)).toBe(true);
    expect(inReach({ x: 2, z: 3 }, shop)).toBe(false);
    expect(inReach({ x: 3, z: 5 }, shop)).toBe(false);
    expect(inReach({ x: 3, z: 4 }, chest)).toBe(false);
    expect(inReach({ x: 3, z: 4 }, { x: 3, z: 2, kind: "npc" })).toBe(true); // a receptionist
  });

  it("the action button picks a shop across its counter", () => {
    const shop = { x: 3, z: 2, kind: "shop" };
    expect(pickUsable({ x: 3, z: 4 }, north, [shop])).toBe(shop);
  });
});
