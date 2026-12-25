import { Script, type LanguageCode } from "./Script";

/** How Pali, Sanskrit and Hindi words are shown: Latin (IAST, ISO 15919) or Devanagari. */
export type ScriptKey = "latn" | "deva";

export const DEFAULT_SCRIPT: ScriptKey = "latn";
export const SCRIPT_STORAGE_KEY = "pali.script";

/** The script stored for this browser, or the default. */
export function parseScript(stored: string | null): ScriptKey {
  return stored === "deva" || stored === "latn" ? stored : DEFAULT_SCRIPT;
}

/** Canonical text in +script+, with the BCP 47 tag to mark it with. */
export function written(text: string, code: LanguageCode, script: ScriptKey): { text: string; lang: string } {
  return script === "deva" ? { text: Script.toDevanagari(text, code), lang: `${code}-Deva` } : { text, lang: `${code}-Latn` };
}
