import { levelFromSamples } from "./AudioLevel";

/** Animates a level meter element (CSS variable --level, 0..1) from a mic track. */
export class AudioMeter {
  private ctx: AudioContext | null = null;
  private frame = 0;

  constructor(private readonly el: HTMLElement) {}

  follow(track: MediaStreamTrack | null): void {
    this.stop();
    if (!track) return;
    this.ctx = new AudioContext();
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 512;
    this.ctx.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      this.el.style.setProperty("--level", (track.enabled ? levelFromSamples(samples) : 0).toFixed(3));
      this.frame = requestAnimationFrame(tick);
    };
    tick();
    // Contexts created without a user gesture start suspended; resume on the next interaction.
    const resume = () => void this.ctx?.resume();
    window.addEventListener("pointerdown", resume, { once: true });
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    void this.ctx?.close();
    this.ctx = null;
    this.el.style.setProperty("--level", "0");
  }
}
