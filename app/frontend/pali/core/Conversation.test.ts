import { describe, expect, it } from "vitest";
import { chooseLanguage, gestureClip, languageStorageKey, parseLine, parseToken } from "./Conversation";

describe("tokens and lines", () => {
  it("parses a token, keeping nulls for punctuation", () => {
    expect(parseToken({ text: "ajā", lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." })).toEqual({ text: "ajā", reading: null, lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." });
    expect(parseToken({ text: "." })).toEqual({ text: ".", reading: null, lemma: null, gloss: null, grammar: null });
    expect(parseToken({ text: "学校", reading: "がっこう", lemma: "学校", gloss: "school", grammar: "noun" })?.reading).toBe("がっこう");
    expect(parseToken({ lemma: "x" })).toBeNull();
  });

  it("parses a line from the server, leaving out what's malformed", () => {
    const line = parseLine({ id: 4, speaker: "npc", language: "pi", text: "Namo.", tokens: [{ text: "Namo", lemma: "namo", gloss: "hello", grammar: null }, 7], gesture: "smiles" });
    expect(line).toEqual({ id: 4, speaker: "npc", language: "pi", text: "Namo.", tokens: [{ text: "Namo", reading: null, lemma: "namo", gloss: "hello", grammar: null }], gesture: "smiles" });
    expect(parseLine({ id: 4, speaker: "cat", language: "pi", text: "x", tokens: [] })).toBeNull();
    expect(parseLine({ id: 4, speaker: "npc", language: "en", text: "x", tokens: [] })).toBeNull();
  });
});

describe("gestures", () => {
  it("finds the clip a stage direction describes", () => {
    expect(gestureClip("points at the well")).toBe("point");
    expect(gestureClip("gestures toward the kiln")).toBe("point");
    expect(gestureClip("joins her palms and bows")).toBe("bow");
    expect(gestureClip("holds out the bowl")).toBe("give");
    expect(gestureClip("hands you a clay cup")).toBe("give");
    expect(gestureClip("beckons you closer")).toBe("beckon");
    expect(gestureClip("nods and smiles")).toBe("emote-yes");
    expect(gestureClip("shakes his head")).toBe("emote-no");
  });

  it("anything else is only words", () => {
    expect(gestureClip("laughs")).toBeNull();
    expect(gestureClip(null)).toBeNull();
  });
});

describe("the conversation's language", () => {
  it("is one of those spoken here, remembered per era in India and per country elsewhere", () => {
    expect(languageStorageKey("modern", "india")).toBe("pali.language.modern");
    expect(languageStorageKey("ancient", "india")).toBe("pali.language.ancient");
    expect(languageStorageKey("modern", "quebec")).toBe("pali.language.quebec");
    expect(chooseLanguage("sa", ["pi", "sa"])).toBe("sa");
    expect(chooseLanguage("sa", ["hi", "pi"])).toBe("hi");
    expect(chooseLanguage(null, ["fr", "pi"])).toBe("fr");
  });
});
