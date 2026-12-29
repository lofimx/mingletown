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

const FRAME_S = 0.02;
const FAINT = 0.004; // quieter than this (RMS) is never a voice
const NOISIEST = 0.012; // a room louder than this: better to send noise than to miss a word
const WORD_S = 0.06; // a word is at least this long
const BEFORE_S = 0.25; // kept around the voice: an "f" is far quieter than its vowel
const AFTER_S = 0.35;

const PEAK = 0.7; // how loud a voice is sent, at its loudest
const MOST = 10; // times louder, at most

/** +voice+ made as loud as somebody close to the microphone: recognisers miss more of a quiet one. Never made quieter. */
export function raised(voice: Float32Array): Float32Array {
  const times = raisedBy(voice);
  return times > 1 ? voice.map((s) => s * times) : voice;
}

/** How many times louder raised() makes it: 1 or more. */
export function raisedBy(voice: Float32Array): number {
  let peak = 0;
  for (const s of voice) peak = Math.max(peak, Math.abs(s));
  return peak > 0 ? Math.max(1, Math.min(MOST, PEAK / peak)) : 1;
}

const FAINTEST_DB = -55;
const LOUDEST_DB = -10;

/** How loud +level+ (RMS) seems, from 0 to 1: ears hear in decibels, so a soft voice shows, too. */
export function pulse(level: number): number {
  const db = 20 * Math.log10(Math.max(level, 1e-6));
  return Math.min(1, Math.max(0, (db - FAINTEST_DB) / (LOUDEST_DB - FAINTEST_DB)));
}

/**
 * The part of a recording with the voice in it, and a moment either side; null
 * if nobody spoke. Recognisers given seconds of quiet make up sentences to fill
 * it, and a recording ends with three (QUIET_MS).
 */
export function spokenPart(samples: Float32Array, rate: number): Float32Array | null {
  const span = voicedSpan(samples, rate);
  return span && samples.slice(...span);
}

/** Where that part is, from sample to sample. */
export function voicedSpan(samples: Float32Array, rate: number): [from: number, to: number] | null {
  const frame = Math.round(rate * FRAME_S);
  const levels = Array.from({ length: Math.floor(samples.length / frame) }, (_, i) => loudness(samples.subarray(i * frame, (i + 1) * frame)));
  if (levels.length === 0) return null;
  const room = Math.min(NOISIEST, [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 10)]);
  const voiced = levels.flatMap((level, i) => (level > Math.max(FAINT, room * ABOVE) ? [i] : []));
  if (voiced.length * FRAME_S < WORD_S) return null;
  const from = voiced[0] * frame - BEFORE_S * rate;
  const to = (voiced[voiced.length - 1] + 1) * frame + AFTER_S * rate;
  return [Math.max(0, Math.round(from)), Math.min(samples.length, Math.round(to))];
}
