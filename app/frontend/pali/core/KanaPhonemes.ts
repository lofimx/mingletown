import { finalUIsSaid, hiragana, said } from "./Japanese";
import table from "./kana_phonemes.json";

/**
 * A Japanese line as phonemes, from its words' readings: the symbols
 * misaki's front end gives (what Kitten TTS 2 Mini and Kokoro were trained
 * on), without its dictionary. Tested against misaki itself
 * (script/pali/kana_phonemes_fixture.py). No pitch accent: misaki's has none.
 */
const KANA = table.kana as Readonly<Record<string, string>>;
const PUNCTUATION: Readonly<Record<string, string>> = { "。": ".", "、": ",", "？": "?", "！": "!", "「": "“", "」": "”", "『": "“", "』": "”", "…": "…", "・": " " };
const OPENING = /^[“(]$/;

export interface KanaToken {
  readonly text: string;
  readonly reading: string | null;
  readonly grammar: string | null;
}

/** One word: long vowels, っ, and ん as the sound after it makes it. */
export function kanaPhonemes(reading: string, grammar: string | null = null): string {
  const kana = said(reading, grammar);
  let out = "";
  let nasal = false; // an ん waiting for the sound after it
  for (let i = 0; i < kana.length;) {
    const key = i + 1 < kana.length && KANA[kana.slice(i, i + 2)] !== undefined ? kana.slice(i, i + 2) : kana[i];
    i += key.length;
    const sound = key === "っ" ? "ʔ" : (KANA[key] ?? "");
    if (nasal) out += assimilated(sound);
    nasal = key === "ん";
    if (nasal) continue;
    const finalU = key === "う" && i === kana.length && finalUIsSaid(kana, grammar);
    out += key === "ー" || (isLong(out, key) && !finalU) ? "ː" : sound;
  }
  return nasal ? `${out}ɴ` : out;
}

function assimilated(next: string): string {
  if (/^[mpb]/.test(next)) return "m";
  if (/^[kɡ]/.test(next)) return "ŋ";
  if (/^[ɲʨʥ]/.test(next)) return "ɲ";
  if (/^[ntdɾz]/.test(next)) return "n";
  return "ɴ";
}

/** Whether +key+ only lengthens the vowel before it: おう, おお, えい, ええ, うう, いい, ああ. */
function isLong(out: string, key: string): boolean {
  const last = out.slice(-1);
  switch (key) {
    case "あ": return last === "a";
    case "い": return last === "i" || last === "e";
    case "う": return last === "o" || last === "ɯ" || last === "ɨ";
    case "え": return last === "e";
    case "お": return last === "o";
    default: return false;
  }
}

/** A line: words spaced, punctuation as misaki writes it. Words without a reading are said only if they're kana. */
export function japanesePhonemes(tokens: readonly KanaToken[]): string {
  let out = "";
  for (const t of tokens) {
    const mark = PUNCTUATION[t.text] ?? (/^[.,?!“”()]$/.test(t.text) ? t.text : null);
    if (mark !== null) {
      out += OPENING.test(mark) && out !== "" ? ` ${mark}` : mark;
      continue;
    }
    const word = kanaPhonemes(t.reading ?? hiragana(t.text), t.grammar);
    if (word !== "") out += (out === "" || /[“( ]$/.test(out) || word.startsWith("ʔ") ? "" : " ") + word;
  }
  return out.replace(/\s+/g, " ").trim();
}
