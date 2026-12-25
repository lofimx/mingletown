import { describe, expect, it } from "vitest";
import { scatterAt } from "./GroundScatter";

const cells = Array.from({ length: 24 * 18 }, (_, i) => [i % 24, Math.floor(i / 24)] as const);

describe("scatterAt", () => {
  it("is always the same for a cell", () => expect(scatterAt(3, 7)).toEqual(scatterAt(3, 7)));

  it("leaves about a fifth of the cells bare", () => {
    const bare = cells.filter(([x, z]) => !scatterAt(x, z).shown).length / cells.length;
    expect(bare).toBeGreaterThan(0.12);
    expect(bare).toBeLessThan(0.28);
  });

  it("turns neighbours differently, every way round", () => {
    const turns = cells.map(([x, z]) => scatterAt(x, z).turn);
    for (let quarter = 0; quarter < 4; quarter++) {
      const share = turns.filter((t) => Math.floor(t / (Math.PI / 2)) === quarter).length / turns.length;
      expect(share).toBeGreaterThan(0.15);
    }
    const alike = cells.filter(([x, z]) => Math.abs(scatterAt(x, z).turn - scatterAt(x + 1, z).turn) < 0.1).length;
    expect(alike / cells.length).toBeLessThan(0.1);
  });
});
