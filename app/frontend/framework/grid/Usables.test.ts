import { describe, expect, it } from "vitest";
import { actionWords, foundWords, parseUsables } from "./Usables";

describe("parseUsables", () => {
  it("reads containers and signs from map data, skipping anything malformed", () => {
    expect(parseUsables([
      { x: 1, z: 2, kind: "chest", name: "Chest", opened: "dungeon:91" },
      { x: 3, z: 2, kind: "sign", name: "Signpost", text: "Hi", dynamic: true },
      { x: "a", z: 2, kind: "chest" },
      { x: 4, z: 2, kind: 7 },
      "junk",
    ])).toEqual([
      { x: 1, z: 2, kind: "chest", name: "Chest", opened: "dungeon:91", text: "", dynamic: false },
      { x: 3, z: 2, kind: "sign", name: "Signpost", opened: null, text: "Hi", dynamic: true },
    ]);
    expect(parseUsables(undefined)).toEqual([]);
  });
});

describe("actionWords", () => {
  it("says what the action button will do, for the prompt", () => {
    expect(actionWords({ kind: "chest", name: "Big chest" })).toBe("open the big chest");
    expect(actionWords({ kind: "small", name: "Seed sack" })).toBe("look in the seed sack");
    expect(actionWords({ kind: "sign", name: "Signpost" })).toBe("read the signpost");
  });
});

describe("foundWords", () => {
  it("says what you found, and whether you keep it", () => {
    expect(foundWords({ opened: true, coins: 20, kept: true }, "Chest")).toBe("You found 20 coins in the chest!");
    expect(foundWords({ opened: true, coins: 1, kept: true }, "Seed sack")).toBe("You found a coin in the seed sack!");
    expect(foundWords({ opened: true, coins: 5, kept: false }, "Barrel")).toBe("You found 5 coins in the barrel. Claim your name to keep coins you find.");
    expect(foundWords({ opened: true, coins: 0, kept: false }, "Pot")).toBe("Nothing in the pot.");
    expect(foundWords({ opened: false, coins: 0, kept: false }, "Chest")).toBe("The chest is already open.");
  });
});
