/**
 * Which TTS engine and voice speaks, and which ASR engine listens, for a
 * language: an override (the lab's own choice, for the admin's browser) if
 * that engine is available, else the configured default, else the first
 * available engine for the language.
 */
export type Where = "browser" | "cloud";
/** What an engine is given: phonemes, or text (Pali, Sanskrit and Hindi in either script; other languages as they're written). */
export type Feed = "phonemes" | "devanagari" | "latin" | "text";

export interface EngineInfo {
  id: string;
  label: string;
  where: Where;
  licence: string;
  /** Never offered in the world (a licence or quality reason, in the label). */
  labOnly: boolean;
  languages: string[];
  feeds: Feed[];
  available: boolean;
}

/** What +engine+ can be given in +language+. */
export function feedsFor(engine: Pick<EngineInfo, "feeds">, language: string): Feed[] {
  const indic = ["pi", "sa", "hi"].includes(language);
  return engine.feeds.filter((f) => f === "phonemes" || (f === "text") !== indic);
}

export interface Choice {
  engine: string;
  voice?: string;
}

export function resolve(
  engines: readonly EngineInfo[],
  language: string,
  defaults: Record<string, Choice | undefined>,
  override?: Choice | null,
  { world = false } = {},
): Choice | null {
  const usable = (id: string | undefined) =>
    engines.find((e) => e.id === id && e.available && e.languages.includes(language) && !(world && e.labOnly));
  if (override && usable(override.engine)) return override;
  const fallback = defaults[language];
  if (fallback && usable(fallback.engine)) return fallback;
  const first = engines.find((e) => usable(e.id));
  return first ? { engine: first.id } : null;
}

/** Engines grouped for a <select>: in the browser first, then the cloud. */
export function grouped(engines: readonly EngineInfo[], language: string): { where: Where; engines: EngineInfo[] }[] {
  return (["browser", "cloud"] as const)
    .map((where) => ({ where, engines: engines.filter((e) => e.where === where && e.languages.includes(language)) }))
    .filter((g) => g.engines.length > 0);
}
