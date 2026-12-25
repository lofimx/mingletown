import { describe, expect, it } from "vitest";
import { parseWords, wordCount } from "./Words";

describe("words I know", () => {
  it("parses each language's level and words, newest first as sent", () => {
    const parsed = parseWords({
      languages: [
        { code: "pi", level: 2, words: [{ lemma: "ajā", gloss: "goat", from: "Bhaddā", known: true }, { lemma: "idha" }, { gloss: "x" }] },
        { code: "en", level: 1, words: [] },
        { code: "sa", words: "no" },
      ],
    });
    expect(parsed).toEqual([
      { code: "pi", level: 2, words: [{ lemma: "ajā", reading: null, gloss: "goat", from: "Bhaddā", known: true }, { lemma: "idha", reading: null, gloss: "", from: null, known: false }] },
      { code: "sa", level: 1, words: [] },
    ]);
    expect(parseWords(null)).toEqual([]);
  });

  it("counts them", () => {
    expect(wordCount([])).toBe("No words yet");
    expect(wordCount([{ lemma: "a", reading: null, gloss: "", from: null, known: true }])).toBe("1 word, 1 known");
    expect(wordCount([{ lemma: "a", reading: null, gloss: "", from: null, known: false }, { lemma: "b", reading: null, gloss: "", from: null, known: true }])).toBe("2 words, 1 known");
  });
});
