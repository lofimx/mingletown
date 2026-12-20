import { describe, expect, it } from "vitest";
import { parseWeapons, reachWords, toHitWords, weaponName, withArticle } from "./Weapons";

describe("Weapons", () => {
  it("parses the page's weapons, leaving out anything malformed", () => {
    expect(parseWeapons([
      { kind: "sword", name: "Sword", to_hit: 0.15, reach: 0.25, art: "dungeon:104" },
      { kind: "bad" },
      "nonsense",
    ])).toEqual([{ kind: "sword", name: "Sword", toHit: 0.15, reach: 0.25, art: "dungeon:104" }]);
    expect(parseWeapons(null)).toEqual([]);
  });

  it("says stats in words for screen readers, and short for the eye", () => {
    expect(toHitWords(0.15)).toEqual({ short: "+15%", long: "15% likelier to hit" });
    expect(toHitWords(0)).toBeNull();
    expect(reachWords(0.25)).toEqual({ short: "+¼", long: "reaches a quarter of a cell further" });
    expect(reachWords(0.75)).toEqual({ short: "+¾", long: "reaches three quarters of a cell further" });
    expect(reachWords(1)).toEqual({ short: "+1", long: "reaches 1 cell further" });
    expect(reachWords(3)).toEqual({ short: "+3", long: "reaches 3 cells further" });
    expect(reachWords(0)).toBeNull();
  });

  it("names weapon kinds, with an article", () => {
    expect(weaponName("battle_axe")).toBe("battle axe");
    expect(withArticle("sword")).toBe("a sword");
    expect(withArticle("axe")).toBe("an axe");
  });
});
