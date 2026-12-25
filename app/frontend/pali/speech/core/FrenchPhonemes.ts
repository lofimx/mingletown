/**
 * French text as the phonemes Kitten TTS 2's French voices were trained on:
 * espeak-ng's (its fr-fr voice, run in the browser by speech/Espeak.ts), with
 * punctuation put back and symbols folded as the voices' own front end does
 * (phonemizer's preserve_punctuation, then misaki's EspeakG2P). Pure: what
 * espeak says is passed in.
 */

/** Text to phonemes, one line per clause, phonemes joined by "_" (Espeak.ts). */
export type Espeak = (text: string) => string;

const MARKS = /\s*[;:,.!?¡¿—…"“”«»(){}[\]]+(?:\s*[;:,.!?¡¿—…"“”«»(){}[\]]+)*\s*/gu;
/** Sounds espeak writes as two letters and the voices as one. */
const FOLDS: readonly [string, string][] = [["tʃ", "ʧ"], ["dʒ", "ʤ"], ["ts", "ʦ"], ["dz", "ʣ"]];

export function frenchPhonemes(text: string, espeak: Espeak): string {
  const line = text.normalize("NFC").replace(/[\u202F\u00A0]/g, " ").replaceAll("’", "'").trim();
  let out = "";
  let at = 0;
  for (const mark of line.matchAll(MARKS)) {
    out += said(line.slice(at, mark.index), espeak) + marked(mark[0]);
    at = mark.index + mark[0].length;
  }
  return (out + said(line.slice(at), espeak)).replace(/\s+/g, " ").trim();
}

function said(words: string, espeak: Espeak): string {
  if (words.trim() === "") return "";
  let ipa = espeak(words).replace(/\([a-z-]+\)/g, "").replace(/\s*\n\s*/g, " "); // (en): a word it read as English
  // Affricates are one phoneme to espeak; the letters of two neighbours aren't joined.
  for (const [from, to] of FOLDS) ipa = ipa.split("_").map((p) => p.replace(from, to)).join("_");
  return ipa.replace(/[_\-\u0361]/g, "").trim();
}

/** Punctuation, spaced as French isn't (the voices learnt it against the word before): « Bonjour » ! is “Bonjour”! */
function marked(mark: string): string {
  const compact = mark.trim().replace(/\s*«\s*/g, " “").replace(/\s*»\s*/g, "” ").replace(/\s+([;:,.!?”])/g, "$1");
  const opens = /^[“([]/.test(compact.trim());
  return `${opens ? " " : ""}${compact.trim()}${/[“([]$/.test(compact.trim()) ? "" : " "}`;
}
