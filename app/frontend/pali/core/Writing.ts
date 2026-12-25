import { isSpaced, japanese, NEWCOMER, romaji, type Reader, type Run } from "./Japanese";
import { isIndic, type LanguageCode } from "./Languages";
import { Script } from "./Script";
import { DEFAULT_SCRIPTS, type Scripts } from "./ScriptChoice";

/**
 * How this player sees words here: the scripts they chose, which French this
 * is (its BCP 47 tag: Québec's fr-CA, France's fr-FR), and how much Japanese
 * they can read.
 */
export interface Writing extends Scripts {
  readonly french: string;
  readonly reader: Reader;
}

export const PLAIN: Writing = { ...DEFAULT_SCRIPTS, french: "fr", reader: NEWCOMER };

/** A word in canonical text: Latin for Pali and Sanskrit, Devanagari (or Latin) for Hindi; Japanese as written, with its reading. */
export interface Word {
  readonly text: string;
  readonly reading?: string | null;
  readonly grammar?: string | null;
  readonly lemma?: string | null;
}

/** A word as it's drawn: its characters (with furigana over some), and the BCP 47 tag to mark it with. */
export interface Written {
  readonly runs: readonly Run[];
  readonly text: string;
  readonly lang: string;
}

const DEVANAGARI = /[\u0900-\u097F]/;
const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

export function written(word: Word, code: LanguageCode, writing: Writing): Written {
  return drawn(code === "ja" ? japanese({ text: word.text, reading: word.reading ?? null, grammar: word.grammar ?? null, lemma: word.lemma ?? null }, writing.ja, writing.reader)
    : [{ text: isIndic(code) ? indic(word.text, code, writing) : word.text, ruby: null }], langOf(code, writing));
}

/** The tag words of +code+ are drawn with. */
export function langOf(code: LanguageCode, writing: Writing): string {
  if (isIndic(code)) return `${code}-${writing.indic === "deva" ? "Deva" : "Latn"}`;
  if (code === "fr") return writing.french;
  return writing.ja === "latn" ? "ja-Latn" : "ja";
}

/** The tag for something the learner wrote, in whichever script they wrote it. */
export function langOfTyped(text: string, code: LanguageCode, writing: Writing): string {
  if (isIndic(code)) return DEVANAGARI.test(text) ? `${code}-Deva` : `${code}-Latn`;
  if (code === "fr") return writing.french;
  return JAPANESE.test(text) ? "ja" : "ja-Latn";
}

/** A name in the player's script; in rōmaji, with capitals. */
export function writtenName(name: Word, code: LanguageCode, writing: Writing): Written {
  if (code !== "ja" || writing.ja !== "latn") return written(name, code, writing);
  return drawn([{ text: capitalised(romaji(name.reading ?? name.text)), ruby: null }], "ja-Latn");
}

/** A name for English sentences: in Latin letters, which every screen reader's voice can read. */
export function plainName(name: Word, code: LanguageCode): string {
  const { text } = writtenName(name, code, { ...PLAIN, ja: "latn" });
  return code === "hi" ? capitalised(text) : text; // Devanagari has no capitals to go by
}

const OPENING = /^[“‘«([]$/u;

export const isWord = (text: string): boolean => /\p{L}/u.test(text);

/**
 * Whether each token has a space before it, as Pali::Language#spaced? joins
 * them: words are spaced; punctuation sticks to the word before it, except
 * opening quotes and brackets, which stick to the word after. In French an
 * elided word sticks to the next (l'école), and a hyphen to the one before
 * (as-tu). Japanese is spaced only for beginners and in rōmaji (its
 * punctuation as ours).
 */
export function spaced(texts: readonly string[], code: LanguageCode, writing: Writing = PLAIN): boolean[] {
  if (code === "ja" && !isSpaced(writing.ja, writing.reader)) return texts.map(() => false);
  return texts.map((text, i) => {
    const before = texts[i - 1];
    if (before === undefined || OPENING.test(before) || /^[「『]$/.test(before)) return false;
    if (code === "fr" && (/\p{L}['’]$/u.test(before) || /^[-‑]\p{L}/u.test(text) || /\p{L}[-‑]$/u.test(before))) return false;
    return isWord(text) || OPENING.test(text) || /^[「『]$/.test(text) || ((code === "fr" || code === "ja") && /^\p{N}/u.test(text));
  });
}

/** Canonical Hindi is Devanagari in what NPCs say, Latin in the catalogue; Pali and Sanskrit are always Latin. */
function indic(text: string, code: "pi" | "sa" | "hi", writing: Writing): string {
  const deva = DEVANAGARI.test(text);
  if (writing.indic === "deva") return deva ? text : Script.toDevanagari(text, code);
  return deva ? Script.toLatin(text, code) : text;
}

function drawn(runs: readonly Run[], lang: string): Written {
  return { runs, text: runs.map((r) => r.text).join(""), lang };
}

const capitalised = (text: string): string => text.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());

/** A catalogue word in +code+ (words may hold a region's own: fr-CA; ja-Hira is the Japanese word's reading). */
export function catalogueWord(words: Readonly<Record<string, string>>, code: LanguageCode, writing: Writing): Word | null {
  const text = (code === "fr" ? words[writing.french] : undefined) ?? words[code];
  return text === undefined ? null : { text, reading: code === "ja" ? (words["ja-Hira"] ?? null) : null };
}
