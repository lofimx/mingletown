import { describe, expect, it } from "vitest";
import { attackWords, heartsLabel, heartsShown, knockoutWords } from "./Fights";

describe("heartsShown", () => {
  it("only while hurt, for people up for a fight, until they refill", () => {
    expect(heartsShown({ fighting: true, hearts: 3, refill_at: 1000 }, 500)).toBe(3);
    expect(heartsShown({ fighting: true, hearts: 3, refill_at: 1000 }, 1000)).toBeNull();
    expect(heartsShown({ fighting: true, hearts: 5 }, 0)).toBeNull();
    expect(heartsShown({ fighting: false, hearts: 3, refill_at: 1000 }, 0)).toBeNull();
    expect(heartsShown({}, 0)).toBeNull();
  });

  it("labels them", () => expect(heartsLabel(2)).toBe("2 of 5 hearts"));
});

describe("attackWords", () => {
  it("your swings", () => {
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 4 }, "rae")).toBe("You hit Bo. Bo has 4 of 5 hearts.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: false, hearts: 5 }, "Rae")).toBe("You missed Bo.");
    expect(attackWords({ by: "Rae", target: null, hit: false }, "Rae")).toBe("Nobody's in reach.");
  });

  it("swings at you", () => {
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 2 }, "Bo")).toBe("Rae hit you. You have 2 of 5 hearts.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 2, weapon: "battle_axe" }, "Bo")).toBe("Rae hit you with a battle axe. You have 2 of 5 hearts.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: false, weapon: "axe" }, "Bo")).toBe("Rae swung at you with an axe and missed.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 4, weapon: "spear" }, "Cy")).toBe("Rae hit Bo with a spear.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: false, hearts: 5 }, "Bo")).toBe("Rae swung at you and missed.");
  });

  it("other people's hits, but not their misses; knock-outs are said separately", () => {
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 3 }, "Cy")).toBe("Rae hit Bo.");
    expect(attackWords({ by: "Rae", target: "Bo", hit: false, hearts: 5 }, "Cy")).toBeNull();
    expect(attackWords({ by: "Rae", target: null, hit: false }, "Cy")).toBeNull();
    expect(attackWords({ by: "Rae", target: "Bo", hit: true, hearts: 0 }, "Rae")).toBeNull();
  });
});

describe("knockoutWords", () => {
  it("from each side", () => {
    expect(knockoutWords({ username: "Bo", by: "Rae" }, "Bo")).toBe("Rae knocked you out. You're back at the start with full hearts.");
    expect(knockoutWords({ username: "Bo", by: "Rae" }, "Rae")).toBe("You knocked out Bo!");
    expect(knockoutWords({ username: "Bo", by: "Rae" }, "Cy")).toBe("Rae knocked out Bo.");
  });
});
