import { japanesePhonemes } from "../core/KanaPhonemes";
import { isIndic } from "../core/Languages";
import { Phonemes } from "../core/Phonemes";
import { Script } from "../core/Script";
import { frenchPhonemes } from "./core/FrenchPhonemes";
import type { Said } from "./core/Speaking";
import { loadEspeak } from "./Espeak";

/**
 * A line as the phonemes its language's voices were trained on: Pali,
 * Sanskrit and Hindi by our own rules (stressed, as espeak would, but for
 * Hindi, unless +stress+ says otherwise); Japanese from its words' readings;
 * French by espeak-ng, loaded the first time.
 */
export async function phonemise({ text, code, tokens = [] }: Said, { stress = code !== "hi" } = {}): Promise<string> {
  if (isIndic(code)) return Phonemes.ipa(Script.normalise(text, code), code, { stress });
  if (code === "fr") return frenchPhonemes(text, await loadEspeak());
  return japanesePhonemes(tokens.length > 0 ? tokens : [{ text, reading: null, grammar: null }]);
}
