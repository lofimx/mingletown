import type { KanaToken } from "../../core/KanaPhonemes";
import { isIndic, type LanguageCode } from "../../core/Languages";
import type { EraKey, RegionKey } from "../../core/MapData";
import { Script } from "../../core/Script";
import type { SpeakRequest } from "../types";
import { feedsFor, resolve, type Choice, type EngineInfo } from "./Registry";

/**
 * Voice in the world (plans/2026-12-24-pali-first-pass.md, phase 7), the
 * pure part: how an NPC's line becomes a request to a browser engine, which
 * engine speaks, whether the player wants voices, and what to say when
 * hearing them fails.
 */

/** Something to say: canonical text, and in Japanese its words with their readings. */
export interface Said {
  readonly text: string;
  readonly code: LanguageCode;
  readonly tokens?: readonly KanaToken[];
}

/** How an NPC sounds (Pali::Persona#voice): a Kitten voice and its speed; and, abroad, the voice they speak Pali with (French and Japanese voices can't). */
export interface NpcVoice {
  readonly name: string;
  readonly pali: string | null;
  readonly speed: number;
}

export function parseVoice(json: unknown): NpcVoice | null {
  const v = (json ?? {}) as Record<string, unknown>;
  if (typeof v.name !== "string" || v.name === "") return null;
  const speed = typeof v.speed === "number" && v.speed >= 0.5 && v.speed <= 2 ? v.speed : 1;
  return { name: v.name, pali: typeof v.pali === "string" ? v.pali : null, speed };
}

/** Saying it again, slowly, for a learner: this much slower. */
export const SLOW = 0.8;

/** The tag device voices are chosen by: Hindi's read Pali and Sanskrit best; +french+ is the French spoken here. */
export function localeOf(code: LanguageCode, french: string): string {
  if (code === "fr") return french;
  return code === "ja" ? "ja-JP" : "hi-IN";
}

/**
 * A line to speak in every form an engine takes: Kitten its phonemes (made
 * by speech/phonemise.ts), device voices text (Devanagari for Pali,
 * Sanskrit and Hindi).
 */
export function speakRequest(said: Said, phonemes: string, voice: NpcVoice | null, engine: EngineInfo, { french = "fr-FR", slow = false } = {}): SpeakRequest {
  const { text, code } = said;
  const latin = Script.normalise(text, code);
  return {
    language: code,
    locale: localeOf(code, french),
    text,
    latin,
    devanagari: isIndic(code) ? Script.toDevanagari(latin, code) : text,
    phonemes,
    feed: feedsFor(engine, code)[0],
    voice: (isIndic(code) ? voice?.pali : null) ?? voice?.name ?? "",
    speed: (voice?.speed ?? 1) * (slow ? SLOW : 1),
  };
}

/**
 * The device's voice for +locale+: one of that country, else of that
 * language. Only voices on the device itself: some browsers list cloud ones
 * too (Chrome's "Google ..."), which would send what's said away.
 */
export function deviceVoice<T extends { readonly lang: string; readonly localService?: boolean }>(all: readonly T[], locale: string): T | undefined {
  const voices = all.filter((v) => v.localService !== false);
  const tag = (v: T) => v.lang.toLowerCase().replace("_", "-");
  const wanted = locale.toLowerCase();
  return voices.find((v) => tag(v) === wanted) ?? voices.find((v) => tag(v).split("-")[0] === wanted.split("-")[0]);
}

/** A browser engine the world may use (Pali::Speech::Config#to_world). */
export interface WorldEngine {
  readonly id: string;
  readonly label: string;
  readonly kind: "kitten" | "web_speech";
  readonly licence: string;
  readonly url: string;
  readonly installed: boolean;
  readonly languages: readonly string[];
  readonly settings: Record<string, unknown>;
}

export interface WorldSpeech {
  readonly browser: readonly WorldEngine[];
  readonly defaults: Readonly<Record<string, Choice>>;
}

export function parseWorldSpeech(json: unknown): WorldSpeech {
  const s = (json ?? {}) as Record<string, unknown>;
  const browser = (Array.isArray(s.browser) ? s.browser : []).flatMap((e): WorldEngine[] => {
    const x = (e ?? {}) as Record<string, unknown>;
    if (typeof x.id !== "string" || (x.kind !== "kitten" && x.kind !== "web_speech")) return [];
    return [{ id: x.id, label: String(x.label ?? x.id), kind: x.kind, licence: String(x.licence ?? ""), url: String(x.url ?? ""), installed: x.installed === true,
      languages: Array.isArray(x.languages) ? x.languages.map(String) : [], settings: (x.settings ?? {}) as Record<string, unknown> }];
  });
  const defaults = typeof s.defaults === "object" && s.defaults !== null ? (s.defaults as Record<string, Choice>) : {};
  return { browser, defaults };
}

/** The engines as the registry sees them: Kitten where its files are installed, the device's voices where it has any. */
export function worldEngines(speech: WorldSpeech, webSpeech: boolean): EngineInfo[] {
  return speech.browser.map((e) => ({
    id: e.id, label: e.label, where: "browser", licence: e.licence, labOnly: false, languages: [...e.languages],
    feeds: e.kind === "web_speech" ? ["devanagari", "text"] : ["phonemes"], available: e.kind === "web_speech" ? webSpeech : e.installed,
  }));
}

/** Which engine speaks +code+ in the world: the one the player prefers, if it speaks it; the configured default if it's here; else any (Kitten before the device's). */
export function worldChoice(speech: WorldSpeech, code: LanguageCode, webSpeech: boolean, preferred: string | null = null): Choice | null {
  const engines = worldEngines(speech, webSpeech).sort((a, b) => Number(a.feeds[0] !== "phonemes") - Number(b.feeds[0] !== "phonemes"));
  return resolve(engines, code, speech.defaults, preferred ? { engine: preferred } : null, { world: true });
}

/** The welcome played on arrival, in the first language spoken there. */
export function welcome(era: EraKey, region: RegionKey): Said {
  switch (region) {
    case "gallia":
    case "quebec":
    case "france": return { text: "Bienvenue!", code: "fr" };
    case "japan": return { text: "ようこそ！", code: "ja", tokens: [{ text: "ようこそ", reading: "ようこそ", grammar: "interj." }, { text: "！", reading: null, grammar: null }] };
    case "india": return era === "ancient" ? { text: "Sāgataṃ!", code: "pi" } : { text: "स्वागत है!", code: "hi" };
  }
}

/** Whether NPCs speak aloud: on, unless the player switched them off (remembered per browser). */
export const VOICE_KEY = "pali.voice";
/** The engine the player prefers (Account settings; remembered per browser): none for the defaults. */
export const ENGINE_KEY = "pali.voice.engine";
export const voiceOn = (stored: string | null): boolean => stored !== "off";

/** What to tell the player when push-to-talk fails (HearingsController's errors, and the microphone's). */
export function hearingTrouble(error: string): string {
  switch (error) {
    case "cancelled": return "";
    case "microphone": return "The microphone isn't available. You can still type.";
    case "tired": return "You've spoken a lot today. You can still type.";
    case "too_long": return "That was too long. Say a shorter line, or type it.";
    case "unavailable": return "Listening isn't available now. You can still type.";
    case "nothing": return "Nothing was heard. Try again, closer to the microphone, or type.";
    default: return "That wasn't heard. Try again, or type.";
  }
}
