import type { JapaneseScript } from "./Japanese";

/** How Pali, Sanskrit and Hindi words are shown: Latin (IAST, ISO 15919) or Devanagari. */
export type ScriptKey = "latn" | "deva";

/** The player's two script switches, each kept per browser: Pali, Sanskrit and Hindi's, and Japanese's. */
export interface Scripts {
  readonly indic: ScriptKey;
  readonly ja: JapaneseScript;
}

export type ScriptFamily = keyof Scripts;

export const DEFAULT_SCRIPTS: Scripts = { indic: "latn", ja: "jpan" };
export const SCRIPT_STORAGE_KEYS: Readonly<Record<ScriptFamily, string>> = { indic: "pali.script", ja: "pali.script.ja" };

/** The scripts stored for this browser, or the defaults. */
export function parseScripts(stored: Readonly<Record<ScriptFamily, string | null>>): Scripts {
  return {
    indic: stored.indic === "deva" || stored.indic === "latn" ? stored.indic : DEFAULT_SCRIPTS.indic,
    ja: stored.ja === "latn" || stored.ja === "jpan" ? stored.ja : DEFAULT_SCRIPTS.ja,
  };
}
