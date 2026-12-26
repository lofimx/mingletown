import { describe, expect, it } from "vitest";
import { frenchPhonemes } from "./FrenchPhonemes";

/** What espeak-ng (roa/fr) gives for these words, as Espeak.ts reads it. */
const SAID: Record<string, string> = {
  "Bonjour": "b_ɔ̃_ʒ_ˈu_ʁ",
  "tu veux un café": "t_y v_ˈø_z œ̃ k_a_f_ˈe",
  "Match": "m_ˈa_tʃ",
  "petit": "p_ə-_t_ˈi",
  "sandwich": "(en)s_ˈa_n_d_w_ɪ_tʃ(fr)",
  "Steven": "_ˈɛ_s t_ˈe _ˈə v_ˈe _ˈə _ˈɛ_n\n",
  "Prithi": "p_ˈe _ˈɛ_ʁ _ˈi t_ˈe _ˈa_ʃ _ˈi\n",
  "Graoully": "ʒ_ˈe _ˈɛ_ʁ ˈa _ˈo _ˈy _ˈɛ_l _ˈɛ_l ˈi\n",
};
const espeak = (text: string) => SAID[text] ?? `<${text}>`;

describe("frenchPhonemes", () => {
  it("puts punctuation back where it was, without French's space before it", () => {
    expect(frenchPhonemes("Bonjour, tu veux un café ?", espeak)).toBe("bɔ̃ʒˈuʁ, ty vˈøz œ̃ kafˈe?");
    expect(frenchPhonemes("« Bonjour ! » petit…", espeak)).toBe("“bɔ̃ʒˈuʁ!” pətˈi…");
  });

  it("writes affricates as one letter, and drops espeak's hyphens and language flags", () => {
    expect(frenchPhonemes("Match", espeak)).toBe("mˈaʧ");
    expect(frenchPhonemes("sandwich", espeak)).toBe("sˈandwɪʧ");
  });

  it("reads a typographic apostrophe as a plain one", () => {
    expect(frenchPhonemes("l’école", espeak)).toBe("<l'école>");
  });

  it("reads a name espeak would spell out, and leaves the words round it to espeak", () => {
    expect(frenchPhonemes("Steven", espeak)).toBe("stevˈɛn");
    expect(frenchPhonemes("Prithi !", espeak)).toBe("pʁitˈi!");
    expect(frenchPhonemes("Graoully", espeak)).toBe("ɡʁaulˈi");
    expect(frenchPhonemes("Bonjour Steven, petit", espeak)).toBe("<Bonjour > stevˈɛn, pətˈi");
  });

  it("reads loanwords, Pali and little words espeak would spell out", () => {
    const spelling = (text: string) => [...text].map((letter) => `ˈ_${letter}`).join(" ");
    const said = (text: string) => frenchPhonemes(text, spelling);
    expect([ "troll", "parking", "Andrew", "she", "mettā" ].map(said)).toEqual([ "tʁˈɔl", "paʁkˈiŋ", "ɑ̃dʁˈu", "ʃə", "mɛtˈa" ]);
  });

  it("says a noise, however long it's written, instead of spelling it", () => {
    expect(frenchPhonemes("Zzz… zzzzz… Zz", espeak)).toBe("ʁˈɔ̃ʃ… ʁˈɔ̃ʃ… ʁˈɔ̃ʃ");
    expect(frenchPhonemes("Pfff. Hmmmm… Psst ! Brrr, ZZZ", espeak)).toBe("pfˈu. ˈœm… psˈit! bʁˈə, ʁˈɔ̃ʃ");
    expect(frenchPhonemes("Chut !", espeak)).toBe("ʃˈyt!");
  });

  it("initials are still spelled", () => {
    const spelling = () => "ˈɛ_s ˈɛ_n s_ˈe ˈɛ_f";
    expect(frenchPhonemes("SNCF", spelling)).toBe("ˈɛs ˈɛn sˈe ˈɛf");
  });
});
