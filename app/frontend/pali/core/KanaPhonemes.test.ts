import { describe, expect, it } from "vitest";
import fixture from "../../../../test/fixtures/files/pali/kana_phonemes.json";
import { japanesePhonemes, kanaPhonemes } from "./KanaPhonemes";

interface Token { text: string; reading?: string; grammar?: string; phonemes?: string }
const LINES = fixture.lines as { tokens: Token[]; misaki: string }[];
const WORDS = LINES.flatMap((l) => l.tokens).filter((t) => t.reading) as Required<Token>[];

describe("KanaPhonemes", () => {
  it.each(WORDS.map((w) => [w.text, w.reading, w.grammar, w.phonemes]))("%s (%s, %s) is said as misaki says it: %s", (_text, reading, grammar, phonemes) => {
    expect(kanaPhonemes(reading, grammar)).toBe(phonemes);
  });

  it.each(LINES.map((l) => [l.misaki, l.tokens] as const))("a whole line: %s", (misaki, tokens) => {
    const ours = japanesePhonemes(tokens.map((t) => ({ text: t.text, reading: t.reading ?? null, grammar: t.grammar ?? null })));
    expect(ours.replaceAll(" ", "")).toBe(misaki.replaceAll(" ", "")); // misaki splits some words smaller
  });

  it("spaces words, not punctuation", () => {
    expect(japanesePhonemes([{ text: "はい", reading: "はい", grammar: "interj." }, { text: "、", reading: null, grammar: null }, { text: "そうです", reading: "そうです", grammar: null }, { text: "。", reading: null, grammar: null }])).toBe("hai, soːdesɨ.");
  });
});
