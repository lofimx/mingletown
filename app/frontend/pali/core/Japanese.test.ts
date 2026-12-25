import { describe, expect, it } from "vitest";
import pairs from "../../../../test/fixtures/files/pali/japanese_pairs.json";
import { furigana, isSpaced, japanese, lemmaReading, romaji, type JapaneseWord, type Reader } from "./Japanese";

const word = (text: string, reading: string | null, lemma: string | null = text, grammar: string | null = null): JapaneseWord => ({ text, reading, lemma, grammar });
const reader = (level: number, ...known: string[]): Reader => ({ level, known: new Set(known) });
const TABERU = word("食べます", "たべます", "食べる", "verb, polite present");

describe("Japanese", () => {
  it.each(pairs.romaji)("%s is %s in rōmaji (%s)", (kana, latin, grammar) => {
    expect(romaji(kana, grammar)).toBe(latin);
  });

  it.each(pairs.lemma_readings)("%s, said %s (%s), is read %s", (lemma, text, reading, expected) => {
    expect(lemmaReading(lemma!, text!, reading!)).toBe(expected);
  });

  it("puts furigana over a word's kanji only", () => {
    expect(furigana("食べます", "たべます")).toEqual([{ text: "食", ruby: "た" }, { text: "べます", ruby: null }]);
    expect(furigana("お茶", "おちゃ")).toEqual([{ text: "お", ruby: null }, { text: "茶", ruby: "ちゃ" }]);
    expect(furigana("学校", "がっこう")).toEqual([{ text: "学校", ruby: "がっこう" }]);
    expect(furigana("コンビニ", "コンビニ")).toEqual([{ text: "コンビニ", ruby: null }]);
  });

  it("shows kana at level 1, furigana at 2 and 3, and from 4 only on words not known", () => {
    expect(japanese(TABERU, "jpan", reader(1))).toEqual([{ text: "たべます", ruby: null }]);
    expect(japanese(TABERU, "jpan", reader(3, "食べる"))[0].ruby).toBe("た");
    expect(japanese(TABERU, "jpan", reader(4, "食べる"))).toEqual([{ text: "食べます", ruby: null }]);
    expect(japanese(TABERU, "jpan", reader(5))[0].ruby).toBe("た");
  });

  it("shows rōmaji at any level, punctuation included", () => {
    expect(japanese(TABERU, "latn", reader(5))).toEqual([{ text: "tabemasu", ruby: null }]);
    expect(japanese(word("。", null, null), "latn", reader(1))).toEqual([{ text: ".", ruby: null }]);
  });

  it("spaces words for beginners and in rōmaji", () => {
    expect([1, 3, 4].map((l) => isSpaced("jpan", reader(l)))).toEqual([true, true, false]);
    expect(isSpaced("latn", reader(5))).toBe(true);
  });
});
