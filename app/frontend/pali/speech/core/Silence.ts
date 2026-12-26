export type Listening = "listening" | "finished" | "nothing";

const QUIET_MS = 3000; // this long without speaking, and you've finished
const NOTHING_MS = 8000; // this long without a word, and there's nothing to hear
const SPOKEN_MS = 150; // shorter than this is a click or a bump
const LEAST = 0.012; // a voice is at least this loud (RMS)
const ABOVE = 2.5; // times the room's own noise

/**
 * Whether someone has finished speaking, from how loud the microphone is
 * (RMS, 0 to 1), a moment at a time. It learns how noisy the room is as it
 * goes. Time is in milliseconds from the start.
 */
export class Silence {
  static readonly start = new Silence(LEAST / ABOVE, 0, 0, 0);

  private constructor(private readonly room: number, private readonly spoken: number, private readonly voiceAt: number, private readonly now: number) {}

  hear(level: number, now: number): Silence {
    const loud = level > Math.max(LEAST, this.room * ABOVE);
    const room = level < this.room ? level : this.room + (level - this.room) * 0.004;
    return new Silence(room, this.spoken + (loud ? now - this.now : 0), loud ? now : this.voiceAt, now);
  }

  get state(): Listening {
    if (this.spoken < SPOKEN_MS) return this.now >= NOTHING_MS ? "nothing" : "listening";
    return this.now - this.voiceAt >= QUIET_MS ? "finished" : "listening";
  }
}

/** How loud +samples+ are: their root mean square. */
export function loudness(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return samples.length > 0 ? Math.sqrt(sum / samples.length) : 0;
}
