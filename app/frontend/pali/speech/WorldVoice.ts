import type { LanguageCode } from "../core/Script";
import { KittenEngine, type KittenSettings } from "./KittenEngine";
import { fetchFile, loadOrt } from "./onnx";
import { speakRequest, worldChoice, worldEngines, type NpcVoice, type WorldSpeech } from "./core/Speaking";
import { Recorder } from "./Recorder";
import type { TtsEngine } from "./types";
import { WebSpeechEngine } from "./WebSpeechEngine";

/**
 * NPCs' voices in the world (phase 7): each line spoken in the browser by
 * the configured engine (Kitten TTS 2, fed our phonemes), else the
 * device's own voices; never a cloud voice. One line at a time: a new one,
 * or stop(), cuts the last short.
 *
 * On arrival a short welcome is made at once (so Kitten's model is loaded
 * and cached before the first reply) and played if voices are on: at once
 * where the browser allows it, else at the player's first key or tap.
 */
export class WorldVoice {
  private readonly engines = new Map<string, TtsEngine>();
  private audio: HTMLAudioElement | null = null;
  private url: string | null = null;
  private turn = 0;

  constructor(private readonly speech: WorldSpeech) {
    for (const info of worldEngines(speech, WebSpeechEngine.available())) {
      const e = speech.browser.find((b) => b.id === info.id)!;
      if (e.kind === "kitten") this.engines.set(e.id, new KittenEngine(info, e.url, e.settings as unknown as KittenSettings, loadOrt, fetchFile));
      else this.engines.set(e.id, new WebSpeechEngine(info));
    }
  }

  /** Whether anything can speak +code+ here. */
  canSpeak(code: LanguageCode): boolean {
    return this.choose(code) !== null;
  }

  async speak(text: string, code: LanguageCode, voice: NpcVoice | null, { slow = false } = {}): Promise<void> {
    this.stop();
    const turn = ++this.turn;
    const engine = this.choose(code);
    if (!engine) return;
    const request = speakRequest(text, code, voice ?? this.defaultVoice(code), engine.info.feeds[0], { slow });
    try {
      const speech = await engine.speak(request);
      if (turn !== this.turn || !speech.audio) return; // cut short, or the device spoke it itself
      this.url = URL.createObjectURL(speech.audio);
      this.audio = new Audio(this.url);
      await this.audio.play();
    } catch (error) {
      console.warn("[Pali] couldn't speak", error); // the line is still written
    }
  }

  /**
   * The welcome: made now (loading the engine), played if +play+, waiting
   * for the first key or tap if the browser won't play sound yet. Returns
   * how it went: "played", "waiting", "made" (not played), or "none".
   */
  async welcome(text: string, code: LanguageCode, play: boolean): Promise<"played" | "waiting" | "made" | "none"> {
    const engine = this.choose(code);
    if (!engine || (!play && engine.info.feeds[0] !== "phonemes")) return "none"; // device voices speak as they make: nothing to warm
    const turn = ++this.turn;
    try {
      const speech = await engine.speak(speakRequest(text, code, this.defaultVoice(code), engine.info.feeds[0]));
      if (!play || !speech.audio) return play ? "played" : "made";
      if (turn !== this.turn) return "made"; // something else is being said
      this.url = URL.createObjectURL(speech.audio);
      const audio = (this.audio = new Audio(this.url));
      try {
        await audio.play();
        return "played";
      } catch {
        const later = () => {
          removeEventListener("pointerdown", later, true);
          removeEventListener("keydown", later, true);
          if (this.audio === audio) void audio.play().catch(() => {});
        };
        addEventListener("pointerdown", later, true);
        addEventListener("keydown", later, true);
        return "waiting";
      }
    } catch (error) {
      console.warn("[Pali] couldn't make the welcome", error);
      return "none";
    }
  }

  stop(): void {
    this.turn++;
    this.audio?.pause();
    this.audio = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    if (WebSpeechEngine.available()) globalThis.speechSynthesis.cancel();
  }

  private choose(code: LanguageCode): TtsEngine | null {
    const choice = worldChoice(this.speech, code, WebSpeechEngine.available());
    return (choice && this.engines.get(choice.engine)) ?? null;
  }

  private defaultVoice(code: LanguageCode): NpcVoice | null {
    const name = this.speech.defaults[code]?.voice;
    return name ? { name, speed: 1 } : null;
  }
}

export interface Heard {
  /** What was heard, as canonical text (Latin). */
  readonly canonical: string;
}

/**
 * Push-to-talk (phase 7): the microphone recorded as a 16 kHz WAV, sent to
 * the server's recogniser (HearingsController), at most +maxSeconds+ long.
 * Errors are words for hearingTrouble: "microphone", or the server's.
 */
export class Ears {
  private readonly recorder = new Recorder();
  private timer = 0;

  constructor(private readonly url: string, private readonly csrf: string, readonly maxSeconds: number) {}

  get listening(): boolean {
    return this.recorder.recording;
  }

  /** Starts listening; +onLimit+ runs if the clip reaches its longest. */
  async start(onLimit: () => void): Promise<void> {
    try {
      await this.recorder.start();
    } catch {
      throw new Error("microphone");
    }
    this.timer = window.setTimeout(onLimit, this.maxSeconds * 1000 - 250);
  }

  /** Stops listening, and asks the server what it heard. */
  async hear(code: LanguageCode, npc: string): Promise<Heard> {
    window.clearTimeout(this.timer);
    const { wav, seconds } = await this.recorder.stop();
    if (seconds < 0.3) throw new Error("nothing");
    const body = new FormData();
    body.set("audio", wav, "clip.wav");
    body.set("language", code);
    body.set("npc", npc);
    const response = await fetch(this.url, { method: "POST", body, headers: { "X-CSRF-Token": this.csrf } });
    const json = (await response.json().catch(() => null)) as { canonical?: unknown; error?: unknown } | null;
    if (!response.ok) throw new Error(typeof json?.error === "string" ? json.error : String(response.status));
    const canonical = typeof json?.canonical === "string" ? json.canonical : "";
    if (canonical === "") throw new Error("nothing");
    return { canonical };
  }

  /** Stops listening and forgets the clip. */
  cancel(): void {
    window.clearTimeout(this.timer);
    if (this.recorder.recording) void this.recorder.stop().catch(() => {});
  }
}
