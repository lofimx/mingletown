import type { LanguageCode } from "../core/Languages";
import { phonemise } from "./phonemise";
import type { KittenSettings } from "./KittenEngine";
import { kittenInWorker } from "./kittenWorker";
import { localeOf, speakRequest, worldChoice, worldEngines, type NpcVoice, type Said, type WorldSpeech } from "./core/Speaking";
import { Sound } from "./Sound";
import { Cancelled, type Speech, type TtsEngine } from "./types";
import { WebSpeechEngine } from "./WebSpeechEngine";

/**
 * NPCs' voices in the world (phase 7): each line spoken in the browser by
 * the configured engine (Kitten TTS 2, fed our phonemes; in Japanese the
 * device's own voice, where it has one), else another that can; never a
 * cloud voice. One line at a time: a new one,
 * or stop(), cuts the last short.
 *
 * On arrival a short welcome is made at once (so Kitten's model is loaded
 * and cached before the first reply) and played if voices are on: at once
 * where the browser allows it, else at the player's first key or tap.
 */
export class WorldVoice {
  private readonly engines = new Map<string, TtsEngine>();
  private readonly sound = Sound.shared; // from the first tap on, so it may speak when a reply comes
  private turn = 0;

  /** +french+: the French spoken here (fr-CA, fr-FR), for the device's voices; +preferred+: the engine the player chose. */
  constructor(private readonly speech: WorldSpeech, private readonly french = "fr-FR", private readonly preferred: string | null = null) {
    for (const info of worldEngines(speech, WebSpeechEngine.available())) {
      const e = speech.browser.find((b) => b.id === info.id)!;
      if (e.kind === "kitten") this.engines.set(e.id, kittenInWorker(info, e.url, e.settings as unknown as KittenSettings));
      else this.engines.set(e.id, new WebSpeechEngine(info));
    }
  }

  /** Whether anything can speak +code+ here. */
  canSpeak(code: LanguageCode): boolean {
    return this.choose(code) !== null;
  }

  /** +onSound+ hears true as a line of ours begins to sound, and false as it ends or is stopped. +onWait+ hears true while the line is being made (seconds, for Kitten Mini), and false once it sounds, or won't. */
  async speak(said: Said, voice: NpcVoice | null, { slow = false, onWait, onSound }: { slow?: boolean; onWait?: (waiting: boolean) => void; onSound?: (sounding: boolean) => void } = {}): Promise<void> {
    this.stop();
    const turn = ++this.turn;
    try {
      const engine = await this.engineFor(said.code);
      if (!engine || turn !== this.turn) return;
      onWait?.(engine.info.feeds[0] === "phonemes"); // the device speaks at once
      const speech = await this.made(engine, said, voice, slow, () => turn === this.turn);
      if (!speech) return;
      if (turn !== this.turn || !speech.audio) return; // cut short, or the device spoke it itself
      await this.sound.play(speech.audio, onSound);
    } catch (error) {
      if (!(error instanceof Cancelled)) console.warn("[Pali] couldn't speak", error); // the line is still written
    } finally {
      onWait?.(false);
    }
  }

  /**
   * The welcome: made now (loading the engine), played if +play+, waiting
   * for the first key or tap if the browser won't play sound yet. Returns
   * how it went: "played", "waiting", "made" (not played), or "none".
   */
  async welcome(said: Said, play: boolean): Promise<"played" | "waiting" | "made" | "none"> {
    const engine = await this.engineFor(said.code);
    if (!engine || (!play && engine.info.feeds[0] !== "phonemes")) return "none"; // device voices speak as they make: nothing to warm
    const turn = ++this.turn;
    try {
      const speech = await this.made(engine, said, null, false);
      if (!speech) return "none";
      if (!play || !speech.audio) return play ? "played" : "made";
      if (turn !== this.turn) return "made"; // something else is being said
      return await this.sound.play(speech.audio);
    } catch (error) {
      if (!(error instanceof Cancelled)) console.warn("[Pali] couldn't make the welcome", error);
      return "none";
    }
  }

  stop(): void {
    this.turn++;
    for (const engine of this.engines.values()) engine.cancel?.();
    this.sound.stop();
    if (WebSpeechEngine.available()) globalThis.speechSynthesis.cancel();
  }

  /** The line made by +engine+, unless it's no longer +wanted+ once its phonemes are ready. */
  private async made(engine: TtsEngine, said: Said, voice: NpcVoice | null, slow: boolean, wanted: () => boolean = () => true): Promise<Speech | null> {
    const phonemes = engine.info.feeds.includes("phonemes") ? await phonemise(said) : "";
    if (!wanted()) return null;
    return engine.speak(speakRequest(said, phonemes, voice ?? this.defaultVoice(said.code), engine.info, { french: this.french, slow }));
  }

  /** Who speaks +code+: the device only where it has a voice for it, else an engine of ours. */
  private async engineFor(code: LanguageCode): Promise<TtsEngine | null> {
    const engine = this.choose(code);
    if (!(engine instanceof WebSpeechEngine) || (await engine.speaks(localeOf(code, this.french)))) return engine;
    return this.choose(code, false);
  }

  private choose(code: LanguageCode, device = WebSpeechEngine.available()): TtsEngine | null {
    const choice = worldChoice(this.speech, code, device, this.preferred);
    return (choice && this.engines.get(choice.engine)) ?? null;
  }

  private defaultVoice(code: LanguageCode): NpcVoice | null {
    const name = this.speech.defaults[code]?.voice;
    return name ? { name, pali: null, speed: 1 } : null;
  }
}
