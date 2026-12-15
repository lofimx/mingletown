import { levelFromSamples } from "./AudioLevel";

/**
 * Animates a level meter element (CSS variable --level, 0..1) from a mic track.
 * For a `role=meter` element it also keeps `aria-valuenow` (0-100) current, in
 * steps of 10 so assistive tech isn't flooded with updates every frame.
 */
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
      const level = track.enabled ? levelFromSamples(samples) : 0;
      this.el.style.setProperty("--level", level.toFixed(3));
      this.setValueNow(level);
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
    this.setValueNow(0);
  }

  private setValueNow(level: number): void {
    if (this.el.getAttribute("role") !== "meter") return;
    const now = String(Math.round(level * 10) * 10);
    if (this.el.getAttribute("aria-valuenow") !== now) this.el.setAttribute("aria-valuenow", now);
  }
}
