/** The languages people here speak (Pali::Language). */
export type LanguageCode = "pi" | "sa" | "hi" | "fr" | "ja";

/** Those written in Latin letters or Devanagari, as the player chooses (Script). */
export type IndicCode = "pi" | "sa" | "hi";

export const LANGUAGES: readonly LanguageCode[] = ["pi", "sa", "hi", "fr", "ja"];

export const LANGUAGE_NAMES: Readonly<Record<LanguageCode, string>> = { pi: "Pali", sa: "Sanskrit", hi: "Hindi", fr: "French", ja: "Japanese" };

export const isLanguage = (code: unknown): code is LanguageCode => LANGUAGES.includes(code as LanguageCode);

export const isIndic = (code: LanguageCode): code is IndicCode => code === "pi" || code === "sa" || code === "hi";
