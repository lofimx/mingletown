import type { LanguageCode } from "../core/Script";
import type { EngineInfo } from "./core/Registry";
import { textFor, type SpeakRequest, type Speech, type TtsEngine, type Voice } from "./types";

/**
 * The device's own voices (Web Speech speechSynthesis): text only, quality
 * varies by device, and there's no audio to download. Hindi voices first;
 * every voice is offered, since some read Devanagari Pali better than others.
 */
export class WebSpeechEngine implements TtsEngine {
  constructor(readonly info: EngineInfo, private readonly synth: SpeechSynthesis | undefined = globalThis.speechSynthesis) {}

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

  async voices(_language: LanguageCode): Promise<Voice[]> {
    const voices = await this.all();
    const hindi = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith("hi");
    return [...voices.filter(hindi), ...voices.filter((v) => !hindi(v))].map((v) => ({ id: v.voiceURI, label: `${v.name} (${v.lang})` }));
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    if (!this.synth) throw new Error("this browser has no speech synthesis");
    const started = performance.now();
    const utterance = new SpeechSynthesisUtterance(textFor(request));
    const voice = (await this.all()).find((v) => v.voiceURI === request.voice);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "hi-IN";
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
