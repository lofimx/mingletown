import { describe, expect, it } from "vitest";
import catalogue from "../../../../app/frontend/pali/core/catalogue.json";
import { ANIMALS } from "../animals.ts";
import { bounds, partsOf } from "../geometry.ts";
import { GENERATED, REPAINTED, UNDRAWN } from "./index.ts";

const keys = Object.keys(catalogue.models);

describe("the object models", () => {
  it("cover the catalogue exactly: every model drawn is built one way, and nothing else is built", () => {
    const built = [...Object.keys(GENERATED), ...Object.keys(REPAINTED)];
    expect(new Set(built).size).toBe(built.length);
    expect(built.sort()).toEqual(keys.filter((k) => !UNDRAWN.has(k) && !k.startsWith("animals/")).sort());
  });

  it("animals in the catalogue are built as animals (rigged, with their clips)", () => {
    for (const key of keys.filter((k) => k.startsWith("animals/"))) expect(Object.keys(ANIMALS)).toContain(key.slice("animals/".length));
  });

  it.each(Object.keys(GENERATED))("%s stands on its cell (ground tiles lie just below it, with a little on top)", (key) => {
    const [min, max] = bounds(partsOf(GENERATED[key]()));
    if (key.startsWith("ground/")) {
      expect(max[1]).toBeLessThan(0.1);
      expect(min[1]).toBeGreaterThanOrEqual(-0.1);
    } else {
      expect(min[1]).toBeGreaterThanOrEqual(-0.001);
    }
  });

  it("give every hall you walk into (catalogue: hall) a roof of its own, to hide while you're inside", () => {
    const halls = Object.entries(catalogue.models).filter(([, m]) => "hall" in m).map(([k]) => k);
    expect(halls.sort()).toEqual(["dining-hall", "meditation-hall", "meditation-hall-ancient", "office"]);
    for (const key of halls) {
      const made = GENERATED[key]();
      expect(Array.isArray(made)).toBe(false);
      if (!Array.isArray(made)) expect(made.roof.length).toBeGreaterThan(0);
    }
  });
});
