import { isIndic, type IndicCode, type LanguageCode } from "./Languages";
import tables from "./scripts.json";

/**
 * Pali, Sanskrit and Hindi in Latin letters or Devanagari. The canonical
 * form, stored and compared everywhere, is Latin: IAST for Pali and
 * Sanskrit, ISO 15919 for Hindi (where ṛ is the flap ड़ and vocalic r is r̥).
 * Latin Hindi shows what's written, inherent a included; pronunciation
 * (which drops many of those) is Phonemes' business.
 *
 * The letter tables live in scripts.json, shared with Pali::Script (Ruby);
 * both are tested against test/fixtures/files/pali/script_pairs.json.
 */
export type SegmentKind = "consonant" | "vowel" | "mark" | "other";

/** One letter (or other character) of Latin text, as the tables read it. */
export interface Segment {
  readonly kind: SegmentKind;
  readonly latin: string;
}

interface Letters {
  readonly vowels: Map<string, { independent: string; sign: string }>;
  readonly consonants: Map<string, string>;
  readonly marks: Map<string, string>;
  /** Latin keys, longest first, for greedy reading. */
  readonly keys: string[];
  /** Devanagari → Latin. */
  readonly fromIndependent: Map<string, string>;
  readonly fromSign: Map<string, string>;
  readonly fromConsonant: Map<string, string>;
  readonly fromMark: Map<string, string>;
}

const VIRAMA = "\u094D";
const NUKTA = "\u093C";
const DIGITS = "०१२३४५६७८९";
/** A diaeresis keeps a and i (or u) apart where they'd read as ai (au). */
const HIATUS: Record<string, string> = { "ï": "i", "ü": "u" };
const DEVANAGARI = /[\u0900-\u097F]/;

const punctuation = new Map(tables.punctuation as [string, string][]);
const fromPunctuation = new Map([...punctuation].map(([latin, deva]) => [deva, latin]));
const velthuis = tables.velthuis as [string, string][];

function letters(code: IndicCode): Letters {
  const t = tables[code] as { vowels: [string, string, string][]; consonants: [string, string][]; marks: [string, string][] };
  const vowels = new Map(t.vowels.map(([latin, independent, sign]) => [latin, { independent, sign }]));
  const consonants = new Map(t.consonants);
  const marks = new Map(t.marks);
  const keys = [...vowels.keys(), ...consonants.keys(), ...marks.keys(), ...punctuation.keys()].sort((a, b) => b.length - a.length);
  return {
    vowels, consonants, marks, keys,
    fromIndependent: new Map(t.vowels.map(([latin, independent]) => [independent, latin])),
    fromSign: new Map(t.vowels.filter(([, , sign]) => sign).map(([latin, , sign]) => [sign, latin])),
    fromConsonant: new Map(t.consonants.map(([latin, deva]) => [deva, latin])),
    fromMark: new Map(t.marks.map(([latin, deva]) => [deva, latin])),
  };
}

const LETTERS: Record<IndicCode, Letters> = { pi: letters("pi"), sa: letters("sa"), hi: letters("hi") };

function segments(latin: string, code: IndicCode): Segment[] {
  const l = LETTERS[code];
  const text = latin.normalize("NFC").toLowerCase();
  const out: Segment[] = [];
  let i = 0;
  while (i < text.length) {
    const hiatus = HIATUS[text[i]];
    if (hiatus) {
      out.push({ kind: "vowel", latin: hiatus });
      i += 1;
      continue;
    }
    const key = l.keys.find((k) => text.startsWith(k, i));
    if (!key) {
      out.push({ kind: "other", latin: text[i] });
      i += 1;
      continue;
    }
    const kind: SegmentKind = l.consonants.has(key) ? "consonant" : l.vowels.has(key) ? "vowel" : l.marks.has(key) ? "mark" : "other";
    out.push({ kind, latin: key });
    i += key.length;
  }
  return out;
}

function toDevanagari(latin: string, code: IndicCode): string {
  const l = LETTERS[code];
  let out = "";
  let pending = false; // a consonant waiting for its vowel
  for (const s of segments(latin, code)) {
    if (s.kind === "vowel") {
      const v = l.vowels.get(s.latin)!;
      out += pending ? v.sign : v.independent;
      pending = false;
      continue;
    }
    if (pending) out += VIRAMA;
    pending = s.kind === "consonant";
    if (s.kind === "consonant") out += l.consonants.get(s.latin);
    else if (s.kind === "mark") out += l.marks.get(s.latin);
    else out += punctuation.get(s.latin) ?? s.latin;
  }
  return pending ? out + VIRAMA : out;
}

function toLatin(devanagari: string, code: IndicCode): string {
  const l = LETTERS[code];
  const chars = [...devanagari.normalize("NFC")];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    let c = chars[i];
    // A nukta letter the language doesn't have (Hindi's ड़ or फ़ in Pali) is read as its plain letter.
    if (chars[i + 1] === NUKTA && l.fromConsonant.has(c + chars[++i])) c += NUKTA;
    const consonant = l.fromConsonant.get(c);
    if (consonant !== undefined) {
      out += consonant;
      const next = chars[i + 1];
      if (next === VIRAMA) i++;
      else if (next !== undefined && l.fromSign.has(next)) out += l.fromSign.get(chars[++i]);
      else out += "a";
      continue;
    }
    const independent = l.fromIndependent.get(c);
    if (independent !== undefined) {
      const apart = out.endsWith("a") && (independent === "i" || independent === "u");
      out += apart ? (independent === "i" ? "ï" : "ü") : independent;
      continue;
    }
    const digit = DIGITS.indexOf(c);
    out += l.fromMark.get(c) ?? fromPunctuation.get(c) ?? (digit >= 0 ? String(digit) : c);
  }
  return out;
}

/**
 * What a learner typed (IAST, Velthuis ASCII or Devanagari), as canonical
 * Latin. Hindi typed in Latin usually leaves off a word's final inherent a
 * ("kamal"), so it's added back. French is only NFC, and Japanese has its
 * character widths folded (NFKC): their words never change.
 */
function normalise(typed: string, code: LanguageCode): string {
  if (!isIndic(code)) return typed.normalize(code === "ja" ? "NFKC" : "NFC");
  if (DEVANAGARI.test(typed)) return toLatin(typed, code);
  let text = typed.normalize("NFC").toLowerCase();
  for (const [ascii, latin] of velthuis) text = text.split(ascii).join(latin);
  text = text.replaceAll("ṁ", "ṃ");
  return code === "hi" ? withFinalA(text) : text;
}

function withFinalA(text: string): string {
  const segs = segments(text, "hi");
  return segs
    .map((s, i) => {
      const next = segs[i + 1];
      const wordEnds = next === undefined || next.kind === "other";
      return s.kind === "consonant" && wordEnds ? `${s.latin}a` : s.latin;
    })
    .join("");
}

export const Script = { toDevanagari, toLatin, normalise, segments };
