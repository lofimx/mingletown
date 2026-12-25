import { describe, expect, it } from "vitest";
import type { Item } from "../core/Items";
import { celebrated } from "./QuestCard";

const item = (name: string): Item => ({ key: name, name, words: {}, model: "m", picture: "", follows: false, verb: "take" });

describe("a finished quest, in words", () => {
  it("names what it was about, and the coins", () => {
    expect(celebrated("The picnic", [item("picnic basket")], 0)).toBe("Quest finished: The picnic. A picnic basket!");
    expect(celebrated("Herbs", [item("feather"), item("ruby")], 5)).toBe("Quest finished: Herbs. A feather, a ruby and 5 gold coins!");
    expect(celebrated("Hello", [], 0)).toBe("Quest finished: Hello. Well done!");
  });
});
