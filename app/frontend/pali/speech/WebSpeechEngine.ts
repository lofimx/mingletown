import type { LanguageCode } from "../core/Languages";
import type { EngineInfo } from "./core/Registry";
import { deviceVoice } from "./core/Speaking";
import { textFor, type SpeakRequest, type Speech, type TtsEngine, type Voice } from "./types";

/**
 * The device's own voices (Web Speech speechSynthesis): text only, quality
 * varies by device, and there's no audio to download. The language's own
 * voices come first (Hindi's for Pali and Sanskrit); every voice is offered,
 * since some read Devanagari Pali better than others. A line without a voice
 * named is said by one of its country (fr-CA), else of its language, on the
 * device itself (never a cloud voice the browser lists).
 */
export class WebSpeechEngine implements TtsEngine {
  constructor(readonly info: EngineInfo, private readonly synth: SpeechSynthesis | undefined = globalThis.speechSynthesis) {
    if (synth && typeof window !== "undefined") window.addEventListener("click", () => this.wake(), { once: true, capture: true });
  }

  /** Safari only lets a page speak by itself once it has spoken in a tap: so it says nothing, in the first. */
  private wake(): void {
    if (!this.synth || this.synth.speaking) return;
    const nothing = new SpeechSynthesisUtterance(" ");
    nothing.volume = 0;
    this.synth.speak(nothing);
  }

  static available(): boolean {
    return typeof globalThis.speechSynthesis !== "undefined";
  }

  private all(): Promise<SpeechSynthesisVoice[]> {
    if (!this.synth) return Promise.resolve([]);
    const now = this.synth.getVoices();
    if (now.length > 0) return Promise.resolve(now);
    return new Promise((resolve) => {
      const done = () => resolve(this.synth!.getVoices());
      this.synth!.addEventListener("voiceschanged", done, { once: true });
      setTimeout(done, 1500); // some browsers never fire it
    });
  }

  async voices(language: LanguageCode): Promise<Voice[]> {
    const voices = await this.all();
    const prefix = language === "fr" || language === "ja" ? language : "hi";
    const own = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith(prefix);
    return [...voices.filter(own), ...voices.filter((v) => !own(v))].map((v) => ({ id: v.voiceURI, label: `${v.name} (${v.lang})` }));
  }

  /** Whether the device itself has a voice for +locale+. */
  async speaks(locale: string): Promise<boolean> {
    return deviceVoice(await this.all(), locale) !== undefined;
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    if (!this.synth) throw new Error("this browser has no speech synthesis");
    const started = performance.now();
    const utterance = new SpeechSynthesisUtterance(textFor(request));
    const voices = await this.all();
    const voice = voices.find((v) => v.voiceURI === request.voice) ?? deviceVoice(voices, request.locale);
    if (!voice) throw new Error(`this device has no voice for ${request.locale}`);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = request.speed;
    await new Promise<void>((resolve, reject) => {
      utterance.onend = () => resolve();
      utterance.onerror = (e) => (e.error === "interrupted" || e.error === "canceled" ? resolve() : reject(new Error(e.error)));
      this.synth!.cancel();
      this.synth!.speak(utterance);
    });
    return { audio: null, dropped: [], ms: Math.round(performance.now() - started) };
  }
}
