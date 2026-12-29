import type { LanguageCode } from "../core/Languages";
import { pulse, raised, raisedBy, Silence, voicedSpan } from "./core/Silence";
import { ASR_RATE, Recorder, wavOf, type Opening } from "./Recorder";

export interface Heard {
  /** What was heard, as canonical text (Latin). */
  readonly canonical: string;
}

/** What somebody is about to say, as far as we know: for finding out what goes wrong (Pali::Recording). */
export interface About {
  /** What they're using: "conversation", "card", "spell", "sewing", "book", "order". */
  readonly source: string;
  readonly language: LanguageCode;
  readonly npc?: string;
  /** What they were asked to say, if anything. */
  readonly expected?: string;
}

/** Where recordings go, unless the player would rather they weren't kept. */
export interface EarsConfig {
  readonly url: string;
  readonly keepUrl: string | null;
  readonly csrf: string;
  readonly maxSeconds: number;
}

export type Why = "finished" | "nothing";

const LINGER_MS = 20_000;

/** An open microphone turns an iPhone's or iPad's sound down: there, it's opened for each line. */
const mayStayOpen = (): boolean => !/iPhone|iPad|iPod/.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Push-to-talk (phase 7): the microphone recorded as a 16 kHz WAV, the part
 * with a voice in it sent to the server's recogniser (HearingsController),
 * at most +maxSeconds+ long. Errors are words for hearingTrouble:
 * "microphone", "cancelled", or the server's.
 *
 * Afterwards the whole recording is kept (RecordingsController), with how it
 * went, even if nothing was heard: above all then. One that was cancelled isn't.
 */
export class Ears {
  private readonly recorder = new Recorder(mayStayOpen() ? LINGER_MS : 0);
  private timer = 0;
  private about: About;
  private opening: Opening | null = null;
  private levels: number[] = [];
  private why: Why | "limit" | "pressed" = "pressed";

  constructor(private readonly config: EarsConfig, private readonly usual: About) {
    this.about = usual;
  }

  /** Not while it's starting, even if the recorder runs by then: a second, impatient press mustn't stop it. */
  get listening(): boolean {
    return !this.starting && this.recorder.recording;
  }

  /** Has the microphone ready before it's asked for, if the player has allowed it before. */
  async warm(): Promise<void> {
    if (!mayStayOpen()) return;
    const allowed = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => null);
    if (allowed?.state === "granted") await this.recorder.hold().catch(() => {});
  }

  /** Lets go of the microphone. */
  release(): void {
    this.recorder.release();
  }

  /**
   * Starts listening; resolves once it is. +onStop+ runs once you've
   * finished ("finished": you spoke, then were quiet, or the clip is at its
   * longest) or never began ("nothing"); +onLevel+ hears how loud you are,
   * from 0 to 1, as an ear would have it. Asked again while the microphone
   * opens (somebody impatient), it's the first asking that counts.
   */
  start(onStop: (why: Why) => void, onLevel: (level: number) => void = () => {}, about: Partial<About> = {}): Promise<void> {
    return (this.starting ??= this.begin(onStop, onLevel, about).finally(() => (this.starting = null)));
  }

  private starting: Promise<void> | null = null;

  private async begin(onStop: (why: Why) => void, onLevel: (level: number) => void, about: Partial<About>): Promise<void> {
    let silence = Silence.start;
    let over = false;
    const levels: number[] = [];
    const stop = (why: Why, reason: typeof this.why = why) => {
      if (over) return;
      over = true;
      this.why = reason;
      onStop(why);
    };
    let ready = false;
    try {
      const opening = await this.recorder.start((level, ms) => {
        levels.push(Number(level.toFixed(4)));
        onLevel(pulse(level));
        silence = silence.hear(level, ms);
        if (ready && silence.state !== "listening") stop(silence.state);
      });
      ready = true;
      Object.assign(this, { opening, levels, why: "pressed", about: { ...this.usual, ...about } });
    } catch (error) {
      throw (error as Error).message === "cancelled" ? error : new Error("microphone");
    }
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => stop("finished", "limit"), this.config.maxSeconds * 1000 - 250);
  }

  /** Stops listening, and asks the server what it heard. */
  async hear(code: LanguageCode, npc: string): Promise<Heard> {
    window.clearTimeout(this.timer);
    const whole = await this.recorder.take();
    const cut = voicedSpan(whole, ASR_RATE);
    if (!cut) {
      this.keep(whole, "nothing");
      throw new Error("nothing");
    }
    const spoken = whole.slice(...cut);
    const body = new FormData();
    body.set("audio", wavOf(raised(spoken)), "clip.wav");
    body.set("language", code);
    body.set("npc", npc);
    const response = await fetch(this.config.url, { method: "POST", body, headers: { "X-CSRF-Token": this.config.csrf } }).catch((error: unknown) => {
      this.keep(whole, "offline", { cut, gain: raisedBy(spoken) });
      throw error;
    });
    const json = (await response.json().catch(() => null)) as { canonical?: unknown; error?: unknown; id?: unknown } | null;
    const canonical = response.ok && typeof json?.canonical === "string" ? json.canonical : "";
    const error = response.ok ? "nothing" : typeof json?.error === "string" ? json.error : String(response.status);
    this.keep(whole, canonical ? "heard" : response.ok ? "empty" : error, { cut, gain: raisedBy(spoken), hearing: json?.id });
    if (canonical === "") throw new Error(error);
    return { canonical };
  }

  /** Stops listening and forgets the clip; unless it stopped because nobody seemed to be speaking. */
  cancel(): void {
    window.clearTimeout(this.timer);
    if (this.recorder.recording && this.why === "nothing") {
      this.why = "pressed";
      void this.recorder.take().then((whole) => this.keep(whole, "nothing", { gaveUp: true })).catch(() => {});
    } else {
      this.recorder.cancel();
    }
  }

  /** Sends the whole recording to be kept, in its own time: nobody waits for it, and nothing depends on it. */
  private keep(whole: Float32Array, outcome: string, { cut = null, gain = 1, hearing, gaveUp = false }: { cut?: readonly [number, number] | null; gain?: number; hearing?: unknown; gaveUp?: boolean } = {}): void {
    const { keepUrl, csrf } = this.config;
    if (!keepUrl || !keepsRecordings() || whole.length === 0) return;
    const { source, language, npc = "", expected = "" } = this.about;
    const body = new FormData();
    body.set("audio", wavOf(whole), "whole.wav");
    for (const [name, value] of Object.entries({ source, language, npc, expected, outcome })) body.set(name, value);
    if (Number.isInteger(hearing)) body.set("hearing_id", String(hearing));
    body.set("telemetry", JSON.stringify({
      opened_ms: this.opening?.ms, warm: this.opening?.warm, microphone: this.opening?.settings, stopped: gaveUp ? "nothing" : this.why,
      levels: this.levels, cut: cut && [Math.round(cut[0]), Math.round(cut[1])], gain: Number(gain.toFixed(3)),
    }));
    void fetch(keepUrl, { method: "POST", body, headers: { "X-CSRF-Token": csrf } }).catch(() => {});
  }
}

/** Whether recordings may be kept: yes, unless switched off (Settings; per browser). */
export const KEEP_KEY = "pali.voice.keep";
export function keepsRecordings(): boolean {
  try {
    return window.localStorage.getItem(KEEP_KEY) !== "off";
  } catch {
    return true;
  }
}
