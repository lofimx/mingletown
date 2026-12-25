import { describe, expect, it } from "vitest";
import fixture from "../../../../test/fixtures/files/pali/phoneme_pairs.json";
import { Phonemes } from "./Phonemes";
import type { LanguageCode } from "./Script";

describe("Phonemes", () => {
  for (const [code, list] of Object.entries(fixture.pairs as unknown as Record<string, [string, string][]>)) {
    it.each(list)(`${code}: %s is said %s`, (text, ipa) => {
      expect(Phonemes.ipa(text, code as LanguageCode)).toBe(ipa);
    });
  }

  it("Pali keeps the vowels Hindi drops: the same letters, said two ways", () => {
    expect(Phonemes.ipa("kamala", "pi")).toBe("kəmələ");
    expect(Phonemes.ipa("kamala", "hi")).toBe("kəməl");
  });

  it("ṃ takes the place of the consonant after it", () => {
    expect(["saṃkhāra", "saṃcaya", "saṃṭhāna", "saṃtosa", "saṃpadā"].map((w) => Phonemes.ipa(w, "pi"))).toEqual([
      "səŋkʰaːɾə", "səɲcəjə", "səɳʈʰaːnə", "səntoːsə", "səmpədaː",
    ]);
  });

  it("e and o are short before two consonants or ṃ, long otherwise (Pali)", () => {
    expect(Phonemes.ipa("seṭṭha", "pi")).toBe("seʈʈʰə");
    expect(Phonemes.ipa("sota", "pi")).toBe("soːtə");
    expect(Phonemes.ipa("tesaṃ", "pi")).toBe("teːsəm");
  });

  it("Hindi keeps a one-syllable word's vowel, and a final vowel after a cluster", () => {
    expect(Phonemes.ipa("na", "hi")).toBe("nə");
    expect(Phonemes.ipa("mitra", "hi")).toBe("mɪtɾə");
  });

  describe("stress (optional; Pali and Sanskrit)", () => {
    const stressed = (text: string, code: LanguageCode = "pi") => Phonemes.ipa(text, code, { stress: true });

    it("falls on a heavy penult: a long vowel, or one closed by a cluster or ṃ", () => {
      expect(stressed("nibbāna")).toBe("nɪbbˈaːnə");
      expect(stressed("dhammassa")).toBe("dʰəmmˈʌssə");
      expect(stressed("saraṇaṃ")).toBe("sˈʌɾəɳəm");
    });

    it("falls on the antepenult when the penult is light, and a stressed short a is ʌ", () => {
      expect(stressed("bhagavato")).toBe("bʰəɡˈʌʋətoː");
      expect(stressed("gacchāmi")).toBe("ɡəccʰˈaːmɪ");
    });

    it("moves back to a heavy syllable before a light antepenult (pītisukhaṃ)", () => {
      expect(stressed("pītisukhaṃ")).toBe("pˈiːtɪsʊkʰəm");
    });

    it("falls on the first vowel of a short word", () => {
      expect(stressed("buddhaṃ saraṇaṃ")).toBe("bˈʊddʰəm sˈʌɾəɳəm");
      expect(stressed("te")).toBe("tˈeː");
    });

    it("keeps nasal vowels whole, and leaves Hindi unmarked", () => {
      expect(stressed("kahām̐", "hi")).toBe("kəhãː");
      expect(stressed("devaḥ", "sa")).toBe("dˈeːʋəhə");
    });
  });

  it("text the tables don't know passes through", () => {
    expect(Phonemes.ipa("3 ajā", "pi")).toBe("3 əɟaː");
  });
});
