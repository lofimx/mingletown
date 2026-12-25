import table from "./kana.json";

/**
 * Japanese words from their readings (a word's kana: hiragana, or katakana
 * for a katakana word), which every word an NPC says comes with: how much
 * help each is written with at a learner's level (kana, furigana, or as the
 * Japanese write it), and rōmaji (modified Hepburn). The same rules as
 * Pali::Japanese (Ruby), tested against the same fixture
 * (test/fixtures/files/pali/japanese_pairs.json). Pure.
 */

/** The Japanese script switch: as Japanese is written, or rōmaji. */
export type JapaneseScript = "jpan" | "latn";

/** A run of a word: its characters, with their reading over them (furigana) or none. */
export interface Run {
  readonly text: string;
  readonly ruby: string | null;
}

export interface JapaneseWord {
  readonly text: string;
  readonly reading: string | null;
  readonly grammar: string | null;
  readonly lemma: string | null;
}

/** What the learner can read: their level in Japanese and the words they know (lemmas). */
export interface Reader {
  readonly level: number;
  readonly known: ReadonlySet<string>;
}

export const NEWCOMER: Reader = { level: 1, known: new Set() };

const ROMAJI = table.romaji as Readonly<Record<string, string>>;
const PARTICLES = table.particles as Readonly<Record<string, string>>;
const SAID = table.said as Readonly<Record<string, string>>;
const LONG: Readonly<Record<string, string>> = { a: "ā", i: "ii", u: "ū", e: "ē", o: "ō" };
const KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー・]+$/u;
const IRREGULAR: Readonly<Record<string, string>> = { "来る": "くる" };
const PUNCTUATION: Readonly<Record<string, string>> = { "。": ".", "、": ",", "？": "?", "！": "!", "「": "“", "」": "”" };

export const isKana = (text: string): boolean => KANA.test(text);

export function hiragana(kana: string): string {
  return kana.replace(/[ァ-ヶ]/g, (c) => String.fromCodePoint(c.codePointAt(0)! - 0x60));
}

/** A reading as it's said, in hiragana: は, へ and を as particles, and words that end in one (こんにちは), are written one way and said another. */
export function said(reading: string, grammar: string | null = null): string {
  const kana = hiragana(reading);
  return (/\bparticle\b/i.test(grammar ?? "") ? PARTICLES[kana] : undefined) ?? SAID[kana] ?? kana;
}

/** Whether a final う is its own sound, as in a verb's plain form (思う: omou), not a long vowel (行こう, 行きましょう). */
export function finalUIsSaid(kana: string, grammar: string | null): boolean {
  return /\bverb\b/i.test(grammar ?? "") && !/volitional/i.test(grammar ?? "") && !kana.endsWith("ょう");
}

export function romaji(reading: string, grammar: string | null = null): string {
  const kana = said(reading, grammar);
  let out = "";
  let double = false;
  const lengthen = () => (out = out.slice(0, -1) + (LONG[out.slice(-1)] ?? out.slice(-1)));
  for (let i = 0; i < kana.length;) {
    const key = kana.length > i + 1 && ROMAJI[kana.slice(i, i + 2)] !== undefined ? kana.slice(i, i + 2) : kana[i];
    i += key.length;
    if (key === "っ") double = true;
    else if (key === "ー") lengthen();
    else if (key === "ん") out += /[あいうえおやゆよ]/.test(kana[i] ?? "") ? "n'" : "n";
    else {
      let sound = ROMAJI[key] ?? key;
      if (double && /^[^aiueo]/.test(sound)) sound = (sound.startsWith("ch") ? "t" : sound[0]) + sound;
      double = false;
      const finalU = key === "う" && i === kana.length && finalUIsSaid(kana, grammar);
      if (isLong(out, key) && !finalU) lengthen();
      else out += sound;
    }
  }
  return out;
}

/** おう, おお and うう are one long vowel, ああ and ええ too; えい and いい stay as they're spelled. */
function isLong(out: string, key: string): boolean {
  if (key === "う") return /[ou]$/.test(out);
  if (key === "お") return out.endsWith("o");
  if (key === "あ") return out.endsWith("a");
  return key === "え" && out.endsWith("e");
}

/** A dictionary form's reading, from a form of it as said (食べます, たべます → 食べる: たべる); null when it can't be told. */
export function lemmaReading(lemma: string, text: string, reading: string | null): string | null {
  if (isKana(lemma)) return lemma;
  if (IRREGULAR[lemma]) return IRREGULAR[lemma];
  if (!reading) return null;
  if (lemma === text) return reading;
  let n = 0;
  while (n < lemma.length && lemma[n] === text[n]) n++;
  const ending = lemma.slice(n);
  const saidEnding = text.slice(n);
  if (n === 0 || (ending !== "" && !isKana(ending)) || !hiragana(reading).endsWith(hiragana(saidEnding))) return null;
  return reading.slice(0, reading.length - saidEnding.length) + ending;
}

/** A word with its reading over its kanji only: 食べます is 食(た)べます. */
export function furigana(text: string, reading: string | null): Run[] {
  if (!reading || isKana(text)) return [{ text, ruby: null }];
  const kana = hiragana(reading);
  let start = 0;
  while (start < text.length && isKana(text[start]) && hiragana(text[start]) === kana[start]) start++;
  let end = 0;
  while (end < text.length - start && isKana(text[text.length - 1 - end]) && hiragana(text[text.length - 1 - end]) === kana[kana.length - 1 - end]) end++;
  const middle = reading.slice(start, reading.length - end);
  if (middle === "") return [{ text, ruby: null }];
  return [
    { text: text.slice(0, start), ruby: null },
    { text: text.slice(start, text.length - end), ruby: middle },
    { text: text.slice(text.length - end), ruby: null },
  ].filter((r) => r.text !== "");
}

/**
 * A word as this learner sees it. Level 1: its reading. Levels 2 and 3: as
 * written, with furigana. Levels 4 and 5: furigana only on words they don't
 * know yet. On the rōmaji switch, always rōmaji.
 */
export function japanese(word: JapaneseWord, script: JapaneseScript, reader: Reader): Run[] {
  const plain = [{ text: word.text, ruby: null }];
  if (script === "latn") return [{ text: word.reading ? romaji(word.reading, word.grammar) : [...word.text].map((c) => PUNCTUATION[c] ?? c).join(""), ruby: null }];
  if (!word.reading) return plain;
  if (reader.level <= 1) return [{ text: word.reading, ruby: null }];
  if (reader.level >= 4 && word.lemma !== null && reader.known.has(word.lemma)) return plain;
  return furigana(word.text, word.reading);
}

/** Beginners' words are spaced (as in children's books), and so is rōmaji; from level 4 there are no spaces, as Japanese is written. */
export const isSpaced = (script: JapaneseScript, reader: Reader): boolean => script === "latn" || reader.level <= 3;
