import { describe, expect, it } from "vitest";
import { chooseLanguage, ERA_LANGUAGES, gestureClip, languageStorageKey, parseLine, parseToken, shown, spaced } from "./Conversation";

describe("tokens and lines", () => {
  it("parses a token, keeping nulls for punctuation", () => {
    expect(parseToken({ text: "ajā", lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." })).toEqual({ text: "ajā", lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." });
    expect(parseToken({ text: "." })).toEqual({ text: ".", lemma: null, gloss: null, grammar: null });
    expect(parseToken({ lemma: "x" })).toBeNull();
  });

  it("parses a line from the server, leaving out what's malformed", () => {
    const line = parseLine({ id: 4, speaker: "npc", language: "pi", text: "Namo.", tokens: [{ text: "Namo", lemma: "namo", gloss: "hello", grammar: null }, 7], gesture: "smiles" });
    expect(line).toEqual({ id: 4, speaker: "npc", language: "pi", text: "Namo.", tokens: [{ text: "Namo", lemma: "namo", gloss: "hello", grammar: null }], gesture: "smiles" });
    expect(parseLine({ id: 4, speaker: "cat", language: "pi", text: "x", tokens: [] })).toBeNull();
    expect(parseLine({ id: 4, speaker: "npc", language: "en", text: "x", tokens: [] })).toBeNull();
  });

  it("spaces words as the server's Reply#text does: punctuation sticks to the word before, opening quotes to the word after", () => {
    expect(spaced(["Idha", ",", "“", "ajā", "”", "!"])).toEqual([false, false, true, false, false, false]);
    expect(spaced(["(", "kiṃ", ")", "Namo"])).toEqual([false, false, false, true]);
  });
});

describe("shown in the chosen script", () => {
  it("Pali and Sanskrit are canonical in Latin", () => {
    expect(shown("ajā", "pi", "latn")).toEqual({ text: "ajā", lang: "pi-Latn" });
    expect(shown("ajā", "pi", "deva")).toEqual({ text: "अजा", lang: "pi-Deva" });
  });

  it("Hindi is canonical in Devanagari", () => {
    expect(shown("नमस्ते", "hi", "deva")).toEqual({ text: "नमस्ते", lang: "hi-Deva" });
    expect(shown("नमस्ते", "hi", "latn").lang).toBe("hi-Latn");
    expect(shown("नमस्ते", "hi", "latn").text).toMatch(/^namaste/);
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
  it("is one of the era's, remembered per era", () => {
    expect(ERA_LANGUAGES).toEqual({ ancient: ["pi", "sa"], modern: ["hi", "pi"] });
    expect(languageStorageKey("modern")).toBe("pali.language.modern");
    expect(chooseLanguage("sa", "ancient")).toBe("sa");
    expect(chooseLanguage("sa", "modern")).toBe("hi");
    expect(chooseLanguage(null, "ancient")).toBe("pi");
  });
});
