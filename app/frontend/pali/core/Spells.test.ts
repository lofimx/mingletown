import { describe, expect, it } from "vitest";
import type { Item } from "./Items";
import { obstacleWords, plain, said, spellsIn } from "./Spells";

const item = (key: string, fr: string, spell = true): Item => ({ key, name: key, words: { fr }, model: key, picture: "", follows: false, verb: "take", ...(spell ? { spell: true } : {}) });
const LIGHT = item("lumiere", "lumière"), FIRE = item("feu", "feu"), KEY = item("cle", "clé", false);

describe("spells", () => {
  it("are read without their accents, capitals and marks", () => {
    expect(plain("  LUMIÈRE !! ")).toBe("lumiere");
  });

  it("are cast by saying their word, alone or in a sentence, but not as part of another word", () => {
    const known = [LIGHT, FIRE];
    expect(said("lumiere", known)).toBe(LIGHT);
    expect(said("Euh… feu, s'il te plaît !", known)).toBe(FIRE);
    expect(said("les feuilles", known)).toBeUndefined();
    expect(said("la clé", [KEY])).toBeUndefined();
    expect(said("", known)).toBeUndefined();
  });

  it("are the bag's spells only", () => {
    expect(spellsIn([KEY, LIGHT])).toEqual([LIGHT]);
  });

  it("say what's in the way, and the word for it once it's known", () => {
    expect(obstacleWords("a deep shadow", LIGHT, "lumière")).toContain("“lumière!”");
    expect(obstacleWords("a deep shadow", undefined, null)).toContain("don't know yet");
  });
});
