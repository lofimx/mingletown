import { Phonemes } from "../../core/Phonemes";
import { Script, type LanguageCode } from "../../core/Script";
import type { SpeakRequest } from "../types";
import { resolve, type Choice, type EngineInfo, type Feed } from "./Registry";

/**
 * Voice in the world (plans/2026-12-24-pali-first-pass.md, phase 7), the
 * pure part: how an NPC's line becomes a request to a browser engine, which
 * engine speaks, whether the player wants voices, and what to say when
 * hearing them fails.
 */

/** How an NPC sounds (Pali::Persona#voice): a Kitten voice and its speed. */
export interface NpcVoice {
  readonly name: string;
  readonly speed: number;
}

export function parseVoice(json: unknown): NpcVoice | null {
  const v = (json ?? {}) as Record<string, unknown>;
  if (typeof v.name !== "string" || v.name === "") return null;
  const speed = typeof v.speed === "number" && v.speed >= 0.5 && v.speed <= 2 ? v.speed : 1;
  return { name: v.name, speed };
}

/** Saying it again, slowly, for a learner: this much slower. */
export const SLOW = 0.8;

/**
 * A line to speak (canonical text: Latin for Pali and Sanskrit, Devanagari
 * or Latin for Hindi) in every form an engine takes: Kitten our phonemes
 * (stressed, as espeak would, but for Hindi), device voices Devanagari.
 */
export function speakRequest(text: string, code: LanguageCode, voice: NpcVoice | null, feed: Feed, { slow = false } = {}): SpeakRequest {
  const latin = Script.normalise(text, code);
  return {
    language: code,
    latin,
    devanagari: Script.toDevanagari(latin, code),
    phonemes: Phonemes.ipa(latin, code, { stress: code !== "hi" }),
    feed,
    voice: voice?.name ?? "",
    speed: (voice?.speed ?? 1) * (slow ? SLOW : 1),
  };
}

/** A browser engine the world may use (Pali::Speech::Config#to_world). */
export interface WorldEngine {
  readonly id: string;
  readonly label: string;
  readonly kind: "kitten" | "web_speech";
  readonly licence: string;
  readonly url: string;
  readonly installed: boolean;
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
    return [{ id: x.id, label: String(x.label ?? x.id), kind: x.kind, licence: String(x.licence ?? ""), url: String(x.url ?? ""), installed: x.installed === true, settings: (x.settings ?? {}) as Record<string, unknown> }];
  });
  const defaults = typeof s.defaults === "object" && s.defaults !== null ? (s.defaults as Record<string, Choice>) : {};
  return { browser, defaults };
}

/** The engines as the registry sees them: Kitten where its files are installed, the device's voices where it has any. */
export function worldEngines(speech: WorldSpeech, webSpeech: boolean): EngineInfo[] {
  return speech.browser.map((e) => ({
    id: e.id, label: e.label, where: "browser", licence: e.licence, labOnly: false, languages: ["pi", "sa", "hi"],
    feeds: e.kind === "web_speech" ? ["devanagari"] : ["phonemes"], available: e.kind === "web_speech" ? webSpeech : e.installed,
  }));
}

/** Which engine speaks +code+ in the world: the configured default if it's here, else any (Kitten before the device's). */
export function worldChoice(speech: WorldSpeech, code: LanguageCode, webSpeech: boolean): Choice | null {
  const engines = worldEngines(speech, webSpeech).sort((a, b) => Number(a.feeds[0] !== "phonemes") - Number(b.feeds[0] !== "phonemes"));
  return resolve(engines, code, speech.defaults, null, { world: true });
}

/** The welcome played on arrival, in the era's first language (canonical text). */
export const WELCOME: Readonly<Record<"ancient" | "modern", { text: string; code: LanguageCode }>> = {
  ancient: { text: "Sāgataṃ!", code: "pi" },
  modern: { text: "स्वागत है!", code: "hi" },
};

/** Whether NPCs speak aloud: on, unless the player switched them off (remembered per browser). */
export const VOICE_KEY = "pali.voice";
export const voiceOn = (stored: string | null): boolean => stored !== "off";

/** What to tell the player when push-to-talk fails (HearingsController's errors, and the microphone's). */
export function hearingTrouble(error: string): string {
  switch (error) {
    case "microphone": return "The microphone isn't available. You can still type.";
    case "tired": return "You've spoken a lot today. You can still type.";
    case "too_long": return "That was too long. Say a shorter line, or type it.";
    case "unavailable": return "Listening isn't available now. You can still type.";
    case "nothing": return "Nothing was heard. Try again, closer to the microphone, or type.";
    default: return "That wasn't heard. Try again, or type.";
  }
}
