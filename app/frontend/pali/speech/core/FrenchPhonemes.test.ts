import { describe, expect, it } from "vitest";
import { frenchPhonemes } from "./FrenchPhonemes";

/** What espeak-ng (roa/fr) gives for these words, as Espeak.ts reads it. */
const SAID: Record<string, string> = {
  "Bonjour": "b_ɔ̃_ʒ_ˈu_ʁ",
  "tu veux un café": "t_y v_ˈø_z œ̃ k_a_f_ˈe",
  "Match": "m_ˈa_tʃ",
  "petit": "p_ə-_t_ˈi",
  "weekend": "(en)w_ˈiː_k_ɛ_n_d(fr)",
};
const espeak = (text: string) => SAID[text] ?? `<${text}>`;

describe("frenchPhonemes", () => {
  it("puts punctuation back where it was, without French's space before it", () => {
    expect(frenchPhonemes("Bonjour, tu veux un café ?", espeak)).toBe("bɔ̃ʒˈuʁ, ty vˈøz œ̃ kafˈe?");
    expect(frenchPhonemes("« Bonjour ! » petit…", espeak)).toBe("“bɔ̃ʒˈuʁ!” pətˈi…");
  });

  it("writes affricates as one letter, and drops espeak's hyphens and language flags", () => {
    expect(frenchPhonemes("Match", espeak)).toBe("mˈaʧ");
    expect(frenchPhonemes("weekend", espeak)).toBe("wˈiːkɛnd");
  });

  it("reads a typographic apostrophe as a plain one", () => {
    expect(frenchPhonemes("l’école", espeak)).toBe("<l'école>");
  });
});
