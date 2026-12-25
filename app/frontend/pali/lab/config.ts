import type { Choice, EngineInfo, Feed } from "../speech/core/Registry";
import { LANGUAGES } from "../core/Languages";
import type { CloudTtsModel } from "../speech/CloudTtsEngine";

/** What the server puts on the lab page (Pali::Speech::Config#to_lab and more). */
export interface LabConfig {
  browser: { id: string; label: string; kind: "kitten" | "kokoro" | "piper" | "web_speech"; licence: string; lab_only: boolean; languages: string[]; url: string; installed: boolean; settings: Record<string, unknown> }[];
  chat_models: string[];
  /** The chat models the comparison set tries. */
  chat_compare: string[];
  stt_compare: string[];
  /** Recognisers with published weights, by model id; the rest are proprietary. */
  open_weights: Record<string, { licence: string; tier: "open" | "restricted" }>;
  defaults: { tts: Record<string, Choice>; asr: Record<string, Choice> };
  local_asr: boolean;
  cloud: boolean;
  languages: { code: string; name: string; native_name: string }[];
  consent: string;
  urls: { models: string; speeches: string; transcriptions: string; ratings: string; clips: string };
}

export interface CloudModels {
  tts: (CloudTtsModel & { formats: string[] })[];
  stt: { id: string; name: string; keyterms: boolean }[];
  error?: string;
}

/** A line to start with in each language (Japanese words with their readings: lab/japaneseLine). */
export const SAMPLES: Record<string, string> = {
  pi: "buddhaṃ saraṇaṃ gacchāmi.",
  sa: "satyam eva jayate.",
  hi: "नमस्ते, आप कैसे हैं?",
  fr: "Bonjour, où est le dépanneur? Il fait froid aujourd'hui.",
  ja: "こんにちは。 学校[がっこう] は どこ です か？",
};
export const PHONEMES: Feed[] = ["phonemes"];
export const TEXT: Feed[] = ["devanagari", "latin", "text"];

export function browserInfo(e: LabConfig["browser"][number], webSpeech: boolean): EngineInfo {
  const isWebSpeech = e.kind === "web_speech";
  return {
    id: e.id, label: e.label, where: "browser", licence: e.licence, labOnly: e.lab_only, languages: e.languages,
    feeds: isWebSpeech ? TEXT : PHONEMES, available: isWebSpeech ? webSpeech : e.installed,
  };
}

export function cloudInfo(model: { id: string; name: string }, configured: boolean): EngineInfo {
  return { id: `cloud:${model.id}`, label: model.name, where: "cloud", licence: "OpenRouter (paid)", labOnly: false, languages: [...LANGUAGES], feeds: TEXT, available: configured };
}

/** How open a recogniser's weights are, best first: the lab lists and compares them in this order. */
const OPENNESS = ["self-hosted", "open", "restricted", "proprietary"] as const;
type Openness = (typeof OPENNESS)[number];
const GROUPS: Record<Openness, string> = {
  "self-hosted": "Self-hosted",
  open: "Open weights",
  restricted: "Open weights, restricted use",
  proprietary: "Proprietary",
};

function openness(config: LabConfig, id: string): Openness {
  if (id === "local") return "self-hosted";
  return config.open_weights[id.replace(/^(stt|chat):/, "")]?.tier ?? "proprietary";
}

const byOpenness = <T>(config: LabConfig, id: (item: T) => string) => (a: T, b: T) =>
  OPENNESS.indexOf(openness(config, id(a))) - OPENNESS.indexOf(openness(config, id(b)));

/**
 * The recognisers the lab offers (the local server, every STT model, the
 * audio-in chat models), grouped by how open their weights are, open ones
 * first, each open one labelled with its licence.
 */
export function recognisers(config: LabConfig, models: CloudModels): { id: string; label: string; group: string }[] {
  const licence = (id: string) => (config.open_weights[id] ? `, ${config.open_weights[id].licence}` : "");
  const all = [
    ...(config.local_asr ? [{ id: "local", label: "Local ASR server" }] : []),
    ...models.stt.map((m) => ({ id: `stt:${m.id}`, label: `${m.name}${licence(m.id)}${m.keyterms ? ", takes keyterms" : ""}` })),
    ...config.chat_models.map((id) => ({ id: `chat:${id}`, label: `${id}${licence(id)} (audio-in chat)` })),
  ];
  return all.sort(byOpenness(config, (r) => r.id)).map((r) => ({ ...r, group: GROUPS[openness(config, r.id)] }));
}

/** The recognisers "Run the comparison set" tries: the local server, the configured STT and chat models that exist; open weights first. */
export function comparisonSet(config: LabConfig, models: CloudModels): string[] {
  const stt = new Set(models.stt.map((m) => m.id));
  return [
    ...(config.local_asr ? ["local"] : []),
    ...config.stt_compare.filter((id) => stt.has(id)).map((id) => `stt:${id}`),
    ...config.chat_compare.filter((id) => config.chat_models.includes(id)).map((id) => `chat:${id}`),
  ].sort(byOpenness(config, (id) => id));
}
