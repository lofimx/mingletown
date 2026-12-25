import { describe, expect, it } from "vitest";
import { catalogueWord, langOfTyped, PLAIN, plainName, spaced, written, writtenName, type Writing } from "./Writing";

const DEVA: Writing = { ...PLAIN, indic: "deva" };
const QUEBEC: Writing = { ...PLAIN, french: "fr-CA" };
const ROMAJI: Writing = { ...PLAIN, ja: "latn" };
const at = (level: number, ...known: string[]): Writing => ({ ...PLAIN, reader: { level, known: new Set(known) } });
const show = (text: string, code: "pi" | "sa" | "hi" | "fr", w: Writing) => {
  const { text: shown, lang } = written({ text }, code, w);
  return { text: shown, lang };
};

describe("written", () => {
  it("Pali and Sanskrit are canonical in Latin, and marked so screen readers don't read them as English", () => {
    expect(show("Jetavana", "pi", PLAIN)).toEqual({ text: "Jetavana", lang: "pi-Latn" });
    expect(show("Dhamma Sineru", "pi", DEVA)).toEqual({ text: "धम्म सिनेरु", lang: "pi-Deva" });
  });

  it("Hindi comes in Devanagari from NPCs, in Latin from the catalogue", () => {
    expect(show("नमस्ते", "hi", DEVA)).toEqual({ text: "नमस्ते", lang: "hi-Deva" });
    expect(show("नमस्ते", "hi", PLAIN).text).toMatch(/^namaste/);
    expect(show("kaṭorā", "hi", DEVA).text).toBe("कटोरा");
  });

  it("French is French, tagged with where it's spoken", () => {
    expect(show("dépanneur", "fr", QUEBEC)).toEqual({ text: "dépanneur", lang: "fr-CA" });
    expect(show("dépanneur", "fr", { ...DEVA, french: "fr-FR" }).lang).toBe("fr-FR");
  });

  it("Japanese follows the learner's level, or the rōmaji switch", () => {
    const word = { text: "学校", reading: "がっこう", lemma: "学校" };
    expect(written(word, "ja", at(1))).toMatchObject({ text: "がっこう", lang: "ja" });
    expect(written(word, "ja", at(2)).runs).toEqual([{ text: "学校", ruby: "がっこう" }]);
    expect(written(word, "ja", ROMAJI)).toMatchObject({ text: "gakkō", lang: "ja-Latn" });
  });

  it("tags what the learner typed by the script they used", () => {
    expect(langOfTyped("नमो", "pi", PLAIN)).toBe("pi-Deva");
    expect(langOfTyped("gakkō wa doko", "ja", PLAIN)).toBe("ja-Latn");
    expect(langOfTyped("がっこう", "ja", ROMAJI)).toBe("ja");
    expect(langOfTyped("bonjour", "fr", QUEBEC)).toBe("fr-CA");
  });
});

describe("names", () => {
  const sato = { text: "佐藤由美子", reading: "さとう ゆみこ" };

  it("are capitalised in rōmaji", () => {
    expect(writtenName(sato, "ja", ROMAJI)).toMatchObject({ text: "Satō Yumiko", lang: "ja-Latn" });
    expect(writtenName(sato, "ja", at(1)).text).toBe("さとう ゆみこ");
  });

  it("are in Latin letters in English sentences", () => {
    expect(plainName(sato, "ja")).toBe("Satō Yumiko");
    expect(plainName({ text: "Josée Lavoie" }, "fr")).toBe("Josée Lavoie");
    expect(plainName({ text: "Bhaddā" }, "pi")).toBe("Bhaddā");
    expect(plainName({ text: "sunītā rāī" }, "hi")).toBe("Sunītā Rāī");
  });
});

describe("spaced", () => {
  it("punctuation sticks to the word before, opening quotes to the word after", () => {
    expect(spaced(["Idha", ",", "“", "ajā", "”", "!"], "pi")).toEqual([false, false, true, false, false, false]);
    expect(spaced(["(", "kiṃ", ")", "Namo"], "pi")).toEqual([false, false, false, true]);
  });

  it("French elisions and inversions join", () => {
    expect(spaced(["Où", "est", "l'", "école", "?", "As", "-tu", "2", "clés"], "fr")).toEqual([false, true, true, false, false, true, false, true, true]);
  });

  it("Japanese is spaced for beginners and in rōmaji", () => {
    const line = ["私", "は", "ゆき", "です", "。"];
    expect(spaced(line, "ja", at(2))).toEqual([false, true, true, true, false]);
    expect(spaced(line, "ja", at(4))).toEqual([false, false, false, false, false]);
    expect(spaced(line, "ja", { ...at(4), ja: "latn" })).toEqual([false, true, true, true, false]);
  });
});

describe("catalogueWord", () => {
  it("prefers the region's French, and brings a Japanese word's reading", () => {
    const words = { fr: "rocher", "fr-CA": "roche", ja: "岩", "ja-Hira": "いわ", pi: "silā" };
    expect(catalogueWord(words, "fr", QUEBEC)?.text).toBe("roche");
    expect(catalogueWord(words, "fr", { ...PLAIN, french: "fr-FR" })?.text).toBe("rocher");
    expect(catalogueWord(words, "ja", PLAIN)).toEqual({ text: "岩", reading: "いわ" });
    expect(catalogueWord(words, "sa", PLAIN)).toBeNull();
  });
});
