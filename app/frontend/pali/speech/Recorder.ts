import { loudness } from "./core/Silence";
import { encodeWav, mono } from "./core/Wav";
import { Sound } from "./Sound";

export const ASR_RATE = 16000;
const METER_MS = 50;
const AWAKE_MS = 1000; // a microphone that gives nothing at all for this long is just a very quiet one

/** How a recording began: for finding out what goes wrong (Pali::Recording). */
export interface Opening {
  /** From being asked to listening (ms). */
  readonly ms: number;
  /** Whether the microphone was open already. */
  readonly warm: boolean;
  /** The microphone's settings, as the browser gives them. */
  readonly settings: Readonly<Record<string, unknown>>;
}

/**
 * Push-to-talk recording: the microphone through MediaRecorder, decoded and
 * turned into a 16 kHz mono WAV (what recognisers and the eval set want).
 *
 * Opening a microphone can take a second or more, and whoever speaks
 * meanwhile isn't recorded: so it stays open +linger+ ms after a recording,
 * and for as long as it's held (hold), until release().
 */
export class Recorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private parts: Blob[] = [];
  private meter: { source: MediaStreamAudioSourceNode; analyser: AnalyserNode; timer: number } | null = null;
  private starting: Promise<Opening> | null = null;
  private turn = 0;
  private held = false;
  private closing = 0;

  constructor(private readonly linger = 0) {}

  get recording(): boolean {
    return this.recorder?.state === "recording";
  }

  /** Opens the microphone, and keeps it open until release(). */
  async hold(): Promise<void> {
    this.held = true;
    await this.open();
    if (!this.held) this.close(); // let go of while it was opening
  }

  release(): void {
    this.held = false;
    if (!this.recording && !this.starting) this.close();
  }

  /**
   * Resolves once it's really listening. +onLevel+ hears how loud it is
   * (RMS) and how long it has been (ms), twenty times a second. Asked again
   * while it's starting, it starts once. An error "cancelled" if stopped first.
   */
  start(onLevel?: (level: number, ms: number) => void): Promise<Opening> {
    return (this.starting ??= this.begin(onLevel).finally(() => (this.starting = null)));
  }

  private async begin(onLevel?: (level: number, ms: number) => void): Promise<Opening> {
    const asked = performance.now(), turn = ++this.turn, warm = this.live;
    window.clearTimeout(this.closing);
    const stream = await this.open();
    if (turn !== this.turn) {
      this.settle();
      throw new Error("cancelled");
    }
    const parts: Blob[] = (this.parts = []);
    const recorder = (this.recorder = new MediaRecorder(stream));
    recorder.addEventListener("dataavailable", (e) => e.data.size > 0 && parts.push(e.data));
    const started = new Promise((resolve) => recorder.addEventListener("start", resolve, { once: true }));
    recorder.start();
    const awake = this.measure(stream, onLevel ?? (() => {}));
    await Promise.race([Promise.all([started, awake]), new Promise((resolve) => window.setTimeout(resolve, AWAKE_MS))]);
    if (turn !== this.turn) throw new Error("cancelled");
    return { ms: Math.round(performance.now() - asked), warm, settings: { ...stream.getAudioTracks()[0]?.getSettings?.() } };
  }

  /** Whether there's an open microphone that works. */
  private get live(): boolean {
    return this.stream?.getAudioTracks().some((t) => t.readyState === "live" && !t.muted) ?? false;
  }

  private opening: Promise<MediaStream> | null = null;

  private open(): Promise<MediaStream> {
    if (this.live) return Promise.resolve(this.stream!);
    return (this.opening ??= (async () => {
      this.close();
      return (this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }));
    })().finally(() => (this.opening = null)));
  }

  private close(): void {
    window.clearTimeout(this.closing);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** After a recording: open a while longer, or for as long as it's held. */
  private settle(): void {
    window.clearTimeout(this.closing);
    if (this.held) return;
    if (this.linger === 0) return this.close();
    this.closing = window.setTimeout(() => this.recording || this.close(), this.linger);
  }

  /** Resolves when the microphone first gives any sound at all (a moment after it opens, on some devices). */
  private measure(stream: MediaStream, onLevel: (level: number, ms: number) => void): Promise<void> {
    // The page's own context, woken by the tap: a new one may be left asleep by the browser, and then nothing is measured.
    const context = Sound.shared.music;
    if (context.state !== "running") void context.resume().catch(() => {});
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const from = performance.now();
    return new Promise((awake) => {
      const timer = window.setInterval(() => {
        if (context.state !== "running") return void context.resume().catch(() => {});
        analyser.getFloatTimeDomainData(samples);
        const level = loudness(samples);
        if (level > 0) awake();
        onLevel(level, performance.now() - from);
      }, METER_MS);
      this.meter = { source, analyser, timer };
    });
  }

  /** Stops, and gives the recording as a 16 kHz WAV with its length. */
  async stop(): Promise<{ wav: Blob; seconds: number }> {
    const samples = await this.take();
    return { wav: wavOf(samples), seconds: samples.length / ASR_RATE };
  }

  /** Stops, and gives the whole recording at 16 kHz. */
  async take(): Promise<Float32Array> {
    return toSamples(await this.finish());
  }

  /** Stops, and forgets it; or doesn't start, if it's still opening. */
  cancel(): void {
    this.turn++;
    if (this.recorder) void this.finish().catch(() => {});
  }

  private async finish(): Promise<Blob> {
    const { recorder, parts } = this;
    if (!recorder) throw new Error("not recording");
    this.recorder = null;
    if (this.meter) {
      window.clearInterval(this.meter.timer);
      this.meter.source.disconnect();
      this.meter = null;
    }
    const stopped = new Promise((resolve) => recorder.addEventListener("stop", resolve, { once: true }));
    if (recorder.state !== "inactive") {
      recorder.stop();
      await stopped;
    }
    this.settle();
    return new Blob(parts, { type: recorder.mimeType });
  }
}

/** Any audio the browser can decode, as a 16 kHz mono WAV. */
export async function toWav(blob: Blob): Promise<{ wav: Blob; seconds: number }> {
  const samples = await toSamples(blob);
  return { wav: wavOf(samples), seconds: samples.length / ASR_RATE };
}

export const wavOf = (samples: Float32Array): Blob => new Blob([encodeWav(samples, ASR_RATE)], { type: "audio/wav" });

/** Decoding resamples to the context's rate, filtering out what 16 kHz can't hold (else an "f" or "s" folds back as noise). */
async function toSamples(blob: Blob): Promise<Float32Array> {
  const decoded = await new OfflineAudioContext(1, 1, ASR_RATE).decodeAudioData(await blob.arrayBuffer());
  return mono(Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i)));
}
