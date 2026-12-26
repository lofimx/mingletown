/**
 * Reading aloud what espeak-ng's French only spells out. Words it takes for
 * English (it has no English here: Espeak.ts) and those it thinks can't be
 * pronounced it says letter by letter: a name ("Steven": "ess, té, e..."), a
 * loanword (troll), a rare spelling (Graoully), a noise ("Zzz": "zed, zed, zed"). Here names are read as they're written, by the usual French rules,
 * and noises as the nearest thing the voices can say. (They can't hold a
 * consonant: given a long z, they say "zuh".) Pure.
 */

/** Words espeak says wrongly without spelling them: these are how they're said. */
const KNOWN: Readonly<Record<string, string>> = { chut: "ʃˈyt", hihi: "iˈi", weekend: "wikˈɛnd" };

/** Noises written as consonants, said as French writes them when it gives them a vowel. */
const NOISES: readonly [RegExp, string][] = [
  [/^z+$/, "ʁˈɔ̃ʃ"], // a snore: "ronch"
  [/^h*m+$|^hm+$/, "ˈœm"], // hum
  [/^pf+t?$/, "pfˈu"], // pfou
  [/^ps+t+$/, "psˈit"], // psitt
];

const VOWEL = /[aeiouyàâäéèêëîïôöùûüœæ]/i;

/** A noise: no vowels, and a letter repeated (Zz, Pff, Hmm, Psst). In capitals three times over, as BBC and SNCF are spelled. */
function isNoise(word: string): boolean {
  if (VOWEL.test(plain(word))) return false;
  return word === word.toUpperCase() ? /(.)\1\1/u.test(word) : /(.)\1/iu.test(word);
}

/** How +word+ (letters only) is said, if espeak would get it wrong; else null. +spelled+: whether espeak spells it out. */
export function reading(word: string, spelled: (word: string) => boolean): string | null {
  const known = KNOWN[word.toLowerCase()];
  if (known) return known;
  if (isNoise(word)) {
    const noise = word.toLowerCase();
    return NOISES.find(([pattern]) => pattern.test(noise))?.[1] ?? `${sounds(noise)}ˈə`; // Brrr, Grrr
  }
  if (word === word.toUpperCase() || !VOWEL.test(plain(word)) || !spelled(word)) return null; // initials are meant to be spelled
  return stressed(sounds(plain(word)));
}

/** Letters and their sound, in order: the first that fits is read. */
const RULES: readonly [RegExp, string][] = [
  [/^(?:eau|au|aw|ow)/, "o"], [/^ew/, "u"], [/^ing$/, "iŋ"], [/^ou|^oo/, "u"], [/^oi/, "wa"], [/^(?:ai|ei)/, "ɛ"], [/^(?:œu|eu|œ)/, "ø"], [/^ee/, "i"],
  [/^(?:an|am|en|em)(?=[^aeiouyhmn])/, "ɑ̃"], [/^(?:on|om)(?=[^aeiouyhmn])/, "ɔ̃"], [/^(?:in|im|yn|ym)(?=[^aeiouyhmn])/, "ɛ̃"],
  [/^tch/, "ʧ"], [/^(?:sch|ch|sh)/, "ʃ"], [/^ph/, "f"], [/^gn/, "ɲ"], [/^qu?/, "k"], [/^ck/, "k"], [/^gu(?=[eiy])/, "ɡ"],
  [/^cc?(?=[eiyéèê])|^ç/, "s"], [/^c+/, "k"], [/^g(?=[eiyéèê])/, "ʒ"], [/^g+/, "ɡ"], [/^j/, "ʒ"], [/^x/, "ks"], [/^h/, ""],
  [/^s+/, "s"], [/^z+/, "z"], [/^r+/, "ʁ"], [/^y(?=[aeou])/, "j"], [/^[iîïy]/, "i"], [/^[aàâä]/, "a"], [/^[oôö]/, "ɔ"], [/^[uùûü]/, "y"],
  [/^é/, "e"], [/^[èêë]/, "ɛ"], [/^e$/, ""], [/^e(?=[^aeiouy]$|[^aeiouyh]{2})/, "ɛ"], [/^e/, "e"],
  [/^([bdfklmnptvw])\1*/, "$1"],
];

/** +word+ in lower case, its accents French's (ā is a). */
const plain = (word: string): string => word.toLowerCase().replace(/[^a-zàâäçéèêëîïôöùûüÿœæ]/gu, (letter) => letter.normalize("NFD")[0]);

function sounds(word: string): string {
  let out = "";
  let rest = word;
  while (rest !== "") {
    const [rule, sound] = RULES.find(([pattern]) => pattern.test(rest)) ?? [/^./u, ""];
    const letters = rule.exec(rest)![0];
    out += sound === "$1" ? letters[0] : sound;
    rest = rest.slice(letters.length);
  }
  return VOWEL.test(word) && !SOUNDED.test(out) ? `${out}ə` : out; // the final e of "the" is all the vowel it has
}

const SOUNDED = /[aeiouyɛøɔɑ]/;

/** Stress on the last vowel, as espeak marks French. */
const stressed = (ipa: string): string => ipa.replace(/([aeiouyɛøɔɑœ]\u0303?)(?=[^aeiouyɛøɔɑœ]*$)/u, "ˈ$1");
