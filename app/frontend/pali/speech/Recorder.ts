import { loudness } from "./core/Silence";
import { encodeWav, mono, resample } from "./core/Wav";

export const ASR_RATE = 16000;
const METER_MS = 50;

/**
 * Push-to-talk recording: the microphone through MediaRecorder, decoded and
 * turned into a 16 kHz mono WAV (what recognisers and the eval set want).
 */
export class Recorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private parts: Blob[] = [];
  private meter: { context: AudioContext; timer: number } | null = null;

  get recording(): boolean {
    return this.recorder?.state === "recording";
  }

  /** +onLevel+ hears how loud it is (RMS) and how long it has been (ms), twenty times a second. */
  async start(onLevel?: (level: number, ms: number) => void): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    this.parts = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.addEventListener("dataavailable", (e) => e.data.size > 0 && this.parts.push(e.data));
    this.recorder.start();
    if (onLevel) this.measure(this.stream, onLevel);
  }

  private measure(stream: MediaStream, onLevel: (level: number, ms: number) => void): void {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const from = performance.now();
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      if (context.state === "running") onLevel(loudness(samples), performance.now() - from);
    }, METER_MS);
    this.meter = { context, timer };
  }

  /** Stops, and gives the recording as a 16 kHz WAV with its length. */
  async stop(): Promise<{ wav: Blob; seconds: number }> {
    const recorder = this.recorder;
    if (!recorder) throw new Error("not recording");
    if (this.meter) {
      window.clearInterval(this.meter.timer);
      void this.meter.context.close();
      this.meter = null;
    }
    const stopped = new Promise((resolve) => recorder.addEventListener("stop", resolve, { once: true }));
    recorder.stop();
    await stopped;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.recorder = null;
    return toWav(new Blob(this.parts, { type: recorder.mimeType }));
  }
}

/** Any audio the browser can decode, as a 16 kHz mono WAV. */
export async function toWav(blob: Blob): Promise<{ wav: Blob; seconds: number }> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    const samples = resample(mono(channels), decoded.sampleRate, ASR_RATE);
    return { wav: new Blob([encodeWav(samples, ASR_RATE)], { type: "audio/wav" }), seconds: samples.length / ASR_RATE };
  } finally {
    void context.close();
  }
}
