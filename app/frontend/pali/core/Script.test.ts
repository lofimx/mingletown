import { describe, expect, it } from "vitest";
import fixture from "../../../../test/fixtures/files/pali/script_pairs.json";
import type { IndicCode } from "./Languages";
import { Script } from "./Script";

type Cases = Record<string, [string, string][]>;
const pairs = fixture.pairs as unknown as Cases;
const velthuis = fixture.velthuis as unknown as Cases;
const normalise = fixture.normalise as unknown as Cases;

describe("Script", () => {
  for (const [code, list] of Object.entries(pairs)) {
    const language = code as IndicCode;

    describe(`${code}: the shared pairs`, () => {
      it.each(list)("%s → %s", (latin, devanagari) => {
        expect(Script.toDevanagari(latin, language)).toBe(devanagari);
      });

      it.each(list)("%s ← %s", (latin, devanagari) => {
        expect(Script.toLatin(devanagari, language)).toBe(latin);
      });
    });
  }

  for (const [code, list] of Object.entries(velthuis)) {
    it.each(list)(`${code}: Velthuis %s reads as %s`, (ascii, latin) => {
      expect(Script.normalise(ascii, code as IndicCode)).toBe(latin);
    });
  }

  for (const [code, list] of Object.entries(normalise)) {
    it.each(list)(`${code}: typed %s is stored as %s`, (typed, canonical) => {
      expect(Script.normalise(typed, code as IndicCode)).toBe(canonical);
    });
  }

  it("capitals become lower case in Devanagari, which has no case", () => {
    expect(Script.toDevanagari("Sukhī hohi!", "pi")).toBe("सुखी होहि!");
  });

  it("ṛ is vocalic r in Pali and Sanskrit, but the flap ड़ in Hindi", () => {
    expect(Script.toDevanagari("ṛ", "sa")).toBe("ऋ");
    expect(Script.toDevanagari("baṛā", "hi")).toBe("बड़ा");
  });

  it("Hindi's nukta letters, in a language without them, read as their plain letters", () => {
    expect(Script.toLatin("लड़की साफ़", "hi")).toBe("laṛakī sāfa");
    expect(Script.toLatin("लड़की साफ़", "pi")).toBe("laḍakī sāpha");
    expect(Script.toLatin("लड़की साफ़", "sa")).toBe("laḍakī sāpha");
  });

  it("a and i next to each other, not ai, are written apart", () => {
    expect(Script.toLatin("गइ", "hi")).toBe("gaï");
    expect(Script.toDevanagari("gaï", "hi")).toBe("गइ");
  });

  it("text in other scripts and digits pass through", () => {
    expect(Script.toDevanagari("4 ajā, OK", "pi")).toBe("4 अजा, ओक्");
    expect(Script.toLatin("४ अजा", "pi")).toBe("4 ajā");
  });

  it("segments: consonants, vowels and marks, for the pronunciation rules", () => {
    expect(Script.segments("kaṃ khe", "pi").map((s) => `${s.kind}:${s.latin}`)).toEqual([
      "consonant:k", "vowel:a", "mark:ṃ", "other: ", "consonant:kh", "vowel:e",
    ]);
  });
});
