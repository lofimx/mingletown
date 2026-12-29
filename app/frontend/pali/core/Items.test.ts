import { describe, expect, it } from "vitest";
import { bagAfter, itemPhrase, itemSources, notTakenWords, outcomeWords, parseItems, parseOutcome, type Item } from "./Items";

const BOWL: Item = { key: "bowl", name: "clay bowl", words: { pi: "pāti", sa: "pātrī", hi: "kaṭorā" }, model: "clay-bowl", picture: "items/bowl.png", follows: false, verb: "take" };
const GOAT: Item = { key: "goat", name: "Kāḷī the goat", words: { pi: "ajā" }, model: "animals/goat", picture: "items/goat.png", follows: true, verb: "lead" };

const PLAIN = { coins: 0, fed: false, name: null, trophies: [], progress: null, next: null };

describe("items", () => {
  it("parses items, dropping the malformed", () => {
    expect(parseItems([{ ...BOWL, words: { ...BOWL.words, en: 7 } }, { key: "x" }, null, "goat"])).toEqual([BOWL]);
    expect(parseItems(null)).toEqual([]);
  });

  it("parses a quest outcome", () => {
    expect(parseOutcome({ quest: "goat", step: "bring", done: false, given: [], taken: [GOAT], by: "daughter" }))
      .toEqual({ quest: "goat", step: "bring", done: false, given: [], taken: [GOAT], by: "daughter", coins: 0, fed: false, name: null, trophies: [], progress: null, next: null });
    expect(parseOutcome({ quest: "goat", step: "find", progress: [1, 3] })?.progress).toEqual([1, 3]);
    expect(parseOutcome({ quest: "goat" })).toBeNull();
    expect(parseOutcome({ quest: "goat", step: "find", given: [GOAT] })?.by).toBeNull();
  });

  it("a finished quest brings its name, its trophies and coins", () => {
    expect(parseOutcome({ quest: "g", step: "s", done: true, name: "Goat", trophies: [BOWL], coins: 3 })).toMatchObject({ done: true, name: "Goat", trophies: [BOWL], coins: 3 });
  });

  it("the bag loses what's taken and gains what's given, once", () => {
    const outcome = { quest: "goat", step: "thanks", done: true, given: [BOWL], taken: [GOAT], by: "potter", ...PLAIN };
    expect(bagAfter([GOAT], outcome)).toEqual([BOWL]);
    expect(bagAfter([BOWL], { ...outcome, taken: [] })).toEqual([BOWL]);
  });

  it("names things with an article, and names as they are", () => {
    expect(itemPhrase(BOWL)).toBe("a clay bowl");
    expect(itemPhrase({ ...BOWL, name: "baguettes", phrase: "two baguettes" })).toBe("two baguettes");
    expect(itemPhrase({ ...BOWL, name: "old pot" })).toBe("an old pot");
    expect(itemPhrase(GOAT)).toBe("Kāḷī the goat");
  });

  it("says what happened", () => {
    expect(outcomeWords({ quest: "goat", step: "find", done: false, given: [GOAT], taken: [], by: null, ...PLAIN }, null)).toEqual(["Kāḷī the goat follows you."]);
    expect(outcomeWords({ quest: "goat", step: "bring", done: false, given: [BOWL], taken: [GOAT], by: "daughter", ...PLAIN }, "Nandā"))
      .toEqual(["Nandā takes Kāḷī the goat.", "Nandā gives you a clay bowl."]);
    expect(outcomeWords({ quest: "bowl", step: "bring", done: true, given: [], taken: [BOWL], by: "cook", ...PLAIN }, "Sunītā Rāī"))
      .toEqual(["Sunītā Rāī takes the clay bowl."]);
    expect(outcomeWords({ quest: "x", step: "y", done: false, given: [BOWL], taken: [], by: null, ...PLAIN }, null)).toEqual(["You have a clay bowl."]);
  });

  it("says what you paid, and that you've eaten", () => {
    const bought = parseOutcome({ quest: "ga_crepe", step: "eat", coins: -1, fed: true })!;
    expect(outcomeWords(bought, "Suzette")).toEqual(["You pay a gold coin.", "Delicious! Your hearts are full."]);
    const spell: Item = { ...BOWL, name: "peace", words: { fr: "faisons la paix" }, spell: true };
    expect(outcomeWords({ quest: "x", step: "y", done: false, given: [spell], taken: [], by: "ga_bric", ...PLAIN }, "Madame Bric")).toEqual(["Madame Bric teaches you some magic words: peace!"]);
  });

  it("finds the things on the map to take", () => {
    expect(itemSources([{ kind: "take", x: 18, z: 5, item: "goat", follows: true }, { kind: "npc", x: 1, z: 1 }, { kind: "take", x: 1, z: 1 }, null]))
      .toEqual([{ x: 18, z: 5, item: "goat", follows: true, plenty: false }]);
  });

  it("says why something can't be taken", () => {
    expect(notTakenWords("carried", "Kāḷī the goat", true)).toBe("Kāḷī the goat is already following you.");
    expect(notTakenWords("not_now", "Kāḷī the goat", true)).toBe("Kāḷī the goat won't come with you now.");
    expect(notTakenWords("carried", "clay bowl", false)).toBe("You already have the clay bowl.");
    expect(notTakenWords("not_now", "clay bowl", false)).toBe("You can't take the clay bowl now.");
  });
});
