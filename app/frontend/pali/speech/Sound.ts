import { encodeWav } from "./core/Wav";

/** What tells a browser that someone's really there. (Not pointerdown: Safari doesn't count it for a finger.) */
const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;

/**
 * The page's one way to make sound. Safari (every browser on an iPhone)
 * only plays what began in a tap, and a line of speech is ready seconds
 * after it. But an audio element that has once played in a tap may play
 * anything from then on, and so may a resumed AudioContext: so both are
 * made once, woken by the first tap or key (with a moment of silence),
 * and used for everything. An element, for speech: unlike an AudioContext
 * it's heard with the phone's silent switch on.
 *
 * What still isn't allowed to play waits for the next tap or key.
 */
export class Sound {
  private static page: Sound | null = null;

  /** The page's. */
  static get shared(): Sound {
    return (this.page ??= new Sound(new Audio(), window));
  }

  private woken = false;
  private url: string | null = null;
  /** What's to be played as soon as it's allowed. */
  private waiting: string | null = null;
  private heard: (sounding: boolean) => void = () => {};
  private context: AudioContext | null = null;

  constructor(private readonly audio: HTMLAudioElement, page: EventTarget) {
    for (const [event, sounding] of [["playing", true], ["ended", false], ["pause", false]] as const) audio.addEventListener(event, () => this.url && audio.src === this.url && this.heard(sounding));
    for (const gesture of GESTURES) page.addEventListener(gesture, () => this.wake(), { capture: true, passive: true });
  }

  /** Plays +clip+ in place of whatever was: "played", or "waiting" for a tap. +onSound+ hears true as it begins to sound, and false as it ends or is stopped. */
  async play(clip: Blob, onSound: (sounding: boolean) => void = () => {}): Promise<"played" | "waiting"> {
    this.stop();
    const url = (this.url = URL.createObjectURL(clip));
    this.heard = onSound;
    this.audio.src = url;
    try {
      await this.audio.play();
    } catch (error) {
      if (this.url !== url) return "played"; // cut short by something newer
      if ((error as Error).name !== "NotAllowedError") throw error;
      this.waiting = url;
      this.woken = false;
      return "waiting";
    }
    return "played";
  }

  stop(): void {
    this.audio.pause();
    if (this.url) {
      this.heard(false);
      URL.revokeObjectURL(this.url);
    }
    this.url = this.waiting = null;
    this.heard = () => {};
  }

  /** For music made note by note. */
  get music(): AudioContext {
    return (this.context ??= new AudioContext());
  }

  /** Someone tapped or pressed a key. */
  private wake(): void {
    // Asked again each time it isn't running: a call, the microphone or another app may have stopped it.
    if (typeof AudioContext !== "undefined" && this.music.state !== "running") void this.music.resume().catch(() => {});
    if (this.waiting !== null) {
      this.waiting = null;
      this.begin();
    } else if (!this.woken && this.url === null) {
      this.audio.src = silence();
      this.begin();
    }
  }

  private begin(): void {
    this.woken = true;
    const src = this.audio.src;
    void this.audio.play().catch((error: Error) => {
      if (error.name !== "NotAllowedError" || this.audio.src !== src) return; // or something newer took its place
      this.woken = false;
      if (this.url === src) this.waiting = src;
    });
  }
}

let quiet: string | null = null;

/** A twentieth of a second of nothing. */
const silence = (): string => (quiet ??= URL.createObjectURL(new Blob([encodeWav(new Float32Array(800), 16000)], { type: "audio/wav" })));
