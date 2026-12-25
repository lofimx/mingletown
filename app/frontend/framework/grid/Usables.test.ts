import { describe, expect, it } from "vitest";
import { actionWords, foundWords, parseUsables } from "./Usables";

describe("parseUsables", () => {
  it("reads containers and signs from map data, skipping anything malformed", () => {
    expect(parseUsables([
      { x: 1, z: 2, kind: "chest", name: "Chest", opened: "dungeon:91" },
      { x: 3, z: 2, kind: "sign", name: "Signpost", text: "Hi", dynamic: true },
      { x: 5, z: 2, kind: "weapon", name: "Sword", weapon: "sword" },
      { x: "a", z: 2, kind: "chest" },
      { x: 4, z: 2, kind: 7 },
      "junk",
    ])).toEqual([
      { x: 1, z: 2, kind: "chest", name: "Chest", opened: "dungeon:91", text: "", dynamic: false, weapon: null },
      { x: 3, z: 2, kind: "sign", name: "Signpost", opened: null, text: "Hi", dynamic: true, weapon: null },
      { x: 5, z: 2, kind: "weapon", name: "Sword", opened: null, text: "", dynamic: false, weapon: "sword" },
    ]);
    expect(parseUsables(undefined)).toEqual([]);
  });
});

describe("actionWords", () => {
  it("says what the action button will do, for the prompt", () => {
    expect(actionWords({ kind: "chest", name: "Big chest" })).toBe("open the big chest");
    expect(actionWords({ kind: "small", name: "Seed sack" })).toBe("look in the seed sack");
    expect(actionWords({ kind: "sign", name: "Signpost" })).toBe("read the signpost");
    expect(actionWords({ kind: "meditate", name: "meditation cell", verb: "meditate in" })).toBe("meditate in the meditation cell");
    expect(actionWords({ kind: "lead", name: "Kāḷī the goat", verb: "lead" })).toBe("lead Kāḷī the goat");
    expect(actionWords({ kind: "weapon", name: "Long sword" })).toBe("take the long sword");
    expect(actionWords({ kind: "rack", name: "Weapon rack" })).toBe("search the weapon rack");
    expect(actionWords({ kind: "shop", name: "Blacksmith" })).toBe("shop with the blacksmith");
    expect(actionWords({ kind: "npc", name: "Security" })).toBe("talk to Security");
  });
});

describe("foundWords", () => {
  it("says what you found, and whether you keep it", () => {
    const found = (coins: number, kept: boolean, weapon: string | null = null) => ({ opened: true, coins, kept, weapon, had: false });
    const chest = { kind: "chest", name: "Chest" };
    expect(foundWords(found(20, true), chest)).toBe("You found 20 coins in the chest!");
    expect(foundWords(found(1, true), { kind: "small", name: "Seed sack" })).toBe("You found a coin in the seed sack!");
    expect(foundWords(found(5, false), { kind: "barrel", name: "Barrel" })).toBe("You found 5 coins in the barrel. Claim your name to keep things you find.");
    expect(foundWords(found(0, false), { kind: "small", name: "Pot" })).toBe("Nothing in the pot.");
    expect(foundWords({ ...found(0, false), opened: false }, chest)).toBe("The chest is already open.");
  });

  it("says weapons found in containers, and taken from the map", () => {
    const found = (coins: number, kept: boolean, weapon: string | null, had = false) => ({ opened: true, coins, kept, weapon, had });
    expect(foundWords(found(20, true, "Axe"), { kind: "chest", name: "Chest" })).toBe("You found 20 coins and an axe in the chest!");
    expect(foundWords(found(0, true, "Spear"), { kind: "rack", name: "Weapon rack" })).toBe("You found a spear in the weapon rack!");
    expect(foundWords(found(0, true, "Sword"), { kind: "weapon", name: "Sword" })).toBe("You took the sword!");
    expect(foundWords(found(0, false, "Sword", true), { kind: "weapon", name: "Sword" })).toBe("You already have a sword.");
    expect(foundWords(found(0, false, "Sword"), { kind: "weapon", name: "Sword" })).toBe("You picked up the sword. Claim your name to keep things you find.");
  });
});
