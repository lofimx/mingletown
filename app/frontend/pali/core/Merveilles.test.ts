import { describe, expect, it } from "vitest";
import { merveille, MERVEILLES, modelOf, parseOwned, pictureOf } from "./Merveilles";

describe("Merveilles", () => {
  it("finds one by its key, with its model and picture", () => {
    const krakinou = merveille("krakinou")!;
    expect([krakinou.name, modelOf(krakinou), pictureOf(krakinou)]).toEqual(["Krakinou", "merveilles/krakinou", "merveilles/krakinou.png"]);
    expect(krakinou.lineEn.length).toBeGreaterThan(5);
    expect(merveille("pikachu")).toBeNull();
  });

  it("reads which you have, in order", () => {
    expect(MERVEILLES).toHaveLength(50);
    expect(parseOwned(["krakinou", 4, "dragonnet", "nobody"]).map((m) => m.key)).toEqual(["krakinou", "dragonnet"]);
    expect(parseOwned(null)).toEqual([]);
  });
});
