import type { IndicCode } from "./Languages";
import { Script, type Segment } from "./Script";

/**
 * How canonical Latin text is said, as IPA in espeak-ng's symbols (the
 * phoneme set the Kitten and Kokoro Hindi voices were trained on), so a Hindi
 * voice can speak Pali and Sanskrit correctly. espeak-ng itself has no Pali
 * or Sanskrit, and its Hindi rules drop vowels those languages keep.
 *
 * - Pali: every inherent a is said; e and o are short before two consonants
 *   (or ṃ), long otherwise; ṃ takes the place of the next consonant, ŋ before
 *   y r l v s h, m at the end of a word (as Pali is recited in India).
 * - Sanskrit: Pali's rules, plus ś ṣ ṛ ai au; e and o are always long; a
 *   word-final ḥ echoes the vowel before it (devaḥ: deːʋəhə).
 * - Hindi: schwa deletion (a word's final a, and a medial a between VC and
 *   CV, checked right to left); ṃ is a nasal consonant before a stop after a
 *   short vowel, a nasal vowel otherwise; ज्ञ (jñ) is ɡj.
 *
 * Stress marks are optional (PhonemeOptions.stress).
 */
const CONSONANTS: Record<string, string> = {
  k: "k", kh: "kʰ", g: "ɡ", gh: "ɡʰ", "ṅ": "ŋ",
  c: "c", ch: "cʰ", j: "ɟ", jh: "ɟʰ", "ñ": "ɲ",
  "ṭ": "ʈ", "ṭh": "ʈʰ", "ḍ": "ɖ", "ḍh": "ɖʰ", "ṇ": "ɳ",
  t: "t", th: "tʰ", d: "d", dh: "dʰ", n: "n",
  p: "p", ph: "pʰ", b: "b", bh: "bʰ", m: "m",
  y: "j", r: "ɾ", l: "l", v: "ʋ", "ś": "ʃ", "ṣ": "ʂ", s: "s", h: "h", "ḷ": "ɭ",
  // Hindi's nukta consonants
  q: "q", "k͟h": "x", "ġ": "ɣ", z: "z", "ž": "ʒ", f: "f", "ṛ": "ɽ", "ṛh": "ɽʰ", "ẏ": "j",
};

const VOWELS: Record<IndicCode, Record<string, string>> = {
  pi: { a: "ə", "ā": "aː", i: "ɪ", "ī": "iː", u: "ʊ", "ū": "uː", e: "eː", o: "oː" },
  sa: { a: "ə", "ā": "aː", i: "ɪ", "ī": "iː", u: "ʊ", "ū": "uː", e: "eː", o: "oː", ai: "əɪ", au: "əʊ", "ṛ": "ɾɪ", "ṝ": "ɾiː", "ḷ": "lɪ", "ḹ": "liː" },
  hi: { a: "ə", "ā": "aː", i: "ɪ", "ī": "iː", u: "ʊ", "ū": "uː", e: "eː", o: "oː", ai: "ɛː", au: "ɔː", "r̥": "ɾɪ", "ê": "æ", "ô": "ɔ" },
};

/** Where each stop and nasal is made, for ṃ. */
const PLACE: Record<string, string> = {};
for (const [nasal, letters] of [["ŋ", "k kh g gh ṅ"], ["ɲ", "c ch j jh ñ"], ["ɳ", "ṭ ṭh ḍ ḍh ṇ"], ["n", "t th d dh n"], ["m", "p ph b bh m"]]) {
  for (const letter of letters.split(" ")) PLACE[letter] = nasal;
}
const LONG = new Set(["ā", "ī", "ū", "e", "o", "ai", "au", "ṝ", "ḹ"]);
const ECHO: Record<string, string> = { a: "ə", "ā": "ə", i: "ɪ", "ī": "ɪ", u: "ʊ", "ū": "ʊ", e: "eː", ai: "ɪ", o: "oː", au: "ʊ" };

const isConsonant = (s: Segment | undefined) => s?.kind === "consonant";
const isVowel = (s: Segment | undefined) => s?.kind === "vowel";
/** Nasalises a vowel (after any stress mark): aː → ãː. */
const nasalised = (ipa: string) => {
  const at = ipa.startsWith(STRESS) ? 1 : 0;
  return (ipa.slice(0, at + 1) + "\u0303" + ipa.slice(at + 1)).normalize("NFC");
};
const STRESS = "ˈ";

export interface PhonemeOptions {
  /**
   * Mark stress as espeak does (ˈ before the vowel; a stressed short a is ʌ):
   * the penult if it is heavy (a long vowel, or one closed by ṃ, ḥ or a
   * consonant cluster), else the antepenult, or a heavy syllable just before
   * a light antepenult; the first vowel of shorter words. The rule (and the
   * heavy-back exception) follows dhammagift/pali-tts (MIT), tuned by ear for
   * Pali. Pali and Sanskrit only: espeak's Hindi stress follows other rules
   * (sˈʌməɟʰnaː, not səmˈʌɟʰnaː), so Hindi stays unmarked for now.
   */
  stress?: boolean;
}

/** Splits segments into words (runs of letters) and what lies between them. */
function words(segments: Segment[]): Segment[][] {
  const out: Segment[][] = [];
  for (const s of segments) {
    const last = out[out.length - 1];
    const letter = s.kind !== "other";
    if (last && (last[0].kind !== "other") === letter) last.push(s);
    else out.push([s]);
  }
  return out;
}

/** Hindi: which inherent a's are dropped (indexes into the word). */
function schwaDeleted(word: Segment[]): Set<number> {
  const kept = word.map((s, i) => ({ s, i }));
  const deletable = (k: number) => kept[k]?.s.latin === "a" && isVowel(kept[k].s) && isConsonant(kept[k - 1]?.s);
  const dropped = new Set<number>();
  const vowels = kept.filter((x) => isVowel(x.s)).length;
  const last = kept.length - 1;
  if (vowels >= 2 && deletable(last) && !(isConsonant(kept[last - 2]?.s) && isConsonant(kept[last - 1]?.s))) {
    dropped.add(kept[last].i);
    kept.pop();
  }
  for (let k = kept.length - 2; k >= 2; k--) {
    const between = isVowel(kept[k - 2].s) && isConsonant(kept[k - 1].s) && isConsonant(kept[k + 1]?.s) && isVowel(kept[k + 2]?.s);
    if (deletable(k) && between) {
      dropped.add(kept[k].i);
      kept.splice(k, 1);
    }
  }
  return dropped;
}

/** The vowel that takes the stress (an index into the word), or null. */
function stressed(segs: Segment[], dropped: Set<number>): number | null {
  const kept = segs.flatMap((s, i) => (dropped.has(i) || s.latin === "’" || s.latin === "m̐" ? [] : [{ s, i }]));
  const vowels = kept.flatMap((x, k) => (isVowel(x.s) ? [k] : []));
  const heavy = (k: number) => {
    if (LONG.has(kept[k].s.latin)) return true;
    const next = kept[k + 1]?.s;
    if (next?.latin === "ṃ" || next?.latin === "ḥ") return true;
    return isConsonant(next) && isConsonant(kept[k + 2]?.s);
  };
  const n = vowels.length;
  if (n === 0) return null;
  if (n < 3) return kept[vowels[0]].i;
  let s = heavy(vowels[n - 2]) ? vowels[n - 2] : vowels[n - 3];
  if (n >= 4 && !heavy(vowels[n - 2]) && !heavy(s) && heavy(vowels[n - 4])) s = vowels[n - 4];
  return kept[s].i;
}

function word(segs: Segment[], code: IndicCode, options: PhonemeOptions): string {
  if (segs[0].kind === "other") return segs.map((s) => s.latin).join("");
  const dropped = code === "hi" ? schwaDeleted(segs) : new Set<number>();
  const stress = options.stress && code !== "hi" ? stressed(segs, dropped) : null;
  const vowels = VOWELS[code];
  const out: string[] = [];
  let lastVowel: string | null = null;

  segs.forEach((s, i) => {
    const next = segs[i + 1];
    if (s.kind === "consonant") {
      if (code === "hi" && s.latin === "j" && next?.latin === "ñ") out.push("ɡ");
      else if (code === "hi" && s.latin === "ñ" && segs[i - 1]?.latin === "j") out.push("j");
      else out.push(CONSONANTS[s.latin] ?? s.latin);
      return;
    }
    if (s.kind === "vowel") {
      if (dropped.has(i)) return;
      let ipa = vowels[s.latin] ?? s.latin;
      const beforeTwo = (isConsonant(next) && isConsonant(segs[i + 2])) || next?.latin === "ṃ";
      if (code === "pi" && (s.latin === "e" || s.latin === "o") && beforeTwo) ipa = s.latin;
      if (i === stress) ipa = STRESS + (s.latin === "a" ? "ʌ" : ipa);
      out.push(ipa);
      lastVowel = s.latin;
      return;
    }
    // marks
    if (s.latin === "ṃ") {
      const place = next && PLACE[next.latin];
      if (code === "hi") {
        if (place && lastVowel !== null && !LONG.has(lastVowel)) out.push(place);
        else out.push(nasalised(out.pop() ?? ""));
      } else if (place) out.push(place);
      else if (isConsonant(next)) out.push("ŋ");
      else out.push("m");
    } else if (s.latin === "m̐") {
      out.push(nasalised(out.pop() ?? ""));
    } else if (s.latin === "ḥ") {
      const final = next === undefined;
      out.push(code === "sa" && final && lastVowel ? `h${ECHO[lastVowel] ?? ""}` : "h");
    }
    // ’ (avagraha) stands for an elided a: nothing is said.
  });
  return out.join("");
}

function ipa(text: string, code: IndicCode, options: PhonemeOptions = {}): string {
  return words(Script.segments(text, code)).map((w) => word(w, code, options)).join("").normalize("NFC");
}

export const Phonemes = { ipa };
