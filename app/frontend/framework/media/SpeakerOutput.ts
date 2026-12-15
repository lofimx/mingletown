import type { LocalMedia } from "./LocalMedia";

type SinkElement = HTMLMediaElement & { setSinkId(id: string): Promise<void> };

/**
 * Routes every remote participant's audio to the chosen speaker via
 * HTMLMediaElement.setSinkId. Where the browser can't choose an output, the
 * system output is used and the speaker picker is hidden.
 */
export class SpeakerOutput {
  static readonly supported = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

  private readonly elements = new Set<HTMLMediaElement>();
  private deviceId: string | null = null;

  /** Keeps the output in sync with the user's speaker choice. */
  follow(media: LocalMedia): void {
    const sync = () => this.use(media.selection.get("audiooutput"));
    media.onChange(sync);
    sync();
  }

  attach(el: HTMLMediaElement): void {
    this.elements.add(el);
    this.apply(el);
  }

  detach(el: HTMLMediaElement): void {
    this.elements.delete(el);
  }

  use(deviceId: string | null): void {
    if (deviceId === this.deviceId) return;
    this.deviceId = deviceId;
    for (const el of this.elements) this.apply(el);
  }

  /** Plays a short chime on the chosen speaker (the "Test speaker" button). */
  playTestSound(): Promise<void> {
    return this.chime([[660, 0], [880, 0.15]], 0.3);
  }

  /** A quiet notification blip, e.g. for an incoming DM. */
  playNotification(): Promise<void> {
    return this.chime([[880, 0], [1320, 0.09]], 0.15);
  }

  private async chime(notes: ReadonlyArray<readonly [number, number]>, volume: number): Promise<void> {
    const ctx = new AudioContext();
    const out = ctx.createMediaStreamDestination();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    gain.connect(out);
    for (const [freq, at] of notes) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + 0.8);
    }
    const audio = new Audio();
    audio.srcObject = out.stream;
    this.apply(audio);
    await audio.play().catch(() => undefined);
    window.setTimeout(() => void ctx.close(), 1000);
  }

  private apply(el: HTMLMediaElement): void {
    if (!SpeakerOutput.supported) return;
    (el as SinkElement).setSinkId(this.deviceId ?? "").catch((e: unknown) => console.warn("[SpeakerOutput] setSinkId failed", e));
  }
}
