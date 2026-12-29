import type { QuestOutcome } from "./Items";
import type { LanguageCode } from "./Languages";

/** How an instrument sounds, simply: its waves (each a multiple of the note, and how loud), and how a note begins and dies away. */
export interface Instrument {
  readonly name: string;
  readonly wave: OscillatorType;
  readonly partials: readonly (readonly [ratio: number, gain: number])[];
  /** Seconds to its loudest. */
  readonly attack: number;
  /** Seconds to die away after that (plucked), or null to be held to the note's end (blown, squeezed). */
  readonly decay: number | null;
  /** Vibrato: how fast (Hz) and how deep (cents). */
  readonly vibrato: readonly [number, number];
  /** Nothing much is heard above this (Hz): lower is mellower. */
  readonly tone: number;
}

export interface Note {
  /** Seconds from the start. */
  readonly at: number;
  readonly for: number;
  /** MIDI number (69 is A4). */
  readonly pitch: number;
}

/** What one instrument plays, and how loud beside the others. */
export interface Part {
  readonly instrument: Instrument;
  readonly loud: number;
  readonly notes: readonly Note[];
}

/** The first part is the melody. */
export interface Tune {
  readonly parts: readonly Part[];
}

const ACCORDION: Instrument = { name: "accordion", wave: "sawtooth", partials: [[1, 0.4], [1.005, 0.35], [0.5, 0.25]], attack: 0.03, decay: null, vibrato: [5.5, 6], tone: 1900 };
const BANSURI: Instrument = { name: "bansuri", wave: "sine", partials: [[1, 0.8], [2, 0.2], [3, 0.07]], attack: 0.06, decay: null, vibrato: [5, 14], tone: 2600 };
const VINA: Instrument = { name: "vīṇā", wave: "triangle", partials: [[1, 0.6], [2, 0.3], [3, 0.14], [0.5, 0.2]], attack: 0.006, decay: 0.9, vibrato: [6, 10], tone: 2400 };
const KOTO: Instrument = { name: "koto", wave: "triangle", partials: [[1, 0.7], [2, 0.25], [4, 0.07], [0.5, 0.15]], attack: 0.004, decay: 0.8, vibrato: [0, 0], tone: 2600 };
/** Under every melody: a soft held chord, and something plucked and deep. */
const CHOIR: Instrument = { name: "strings", wave: "sawtooth", partials: [[0.997, 0.3], [1, 0.3], [1.004, 0.3]], attack: 0.12, decay: null, vibrato: [4.5, 5], tone: 1100 };
const BASS: Instrument = { name: "bass", wave: "triangle", partials: [[1, 0.9], [2, 0.3], [3, 0.1]], attack: 0.008, decay: 0.8, vibrato: [0, 0], tone: 900 };

type Line = readonly (readonly [pitch: number, beats: number])[];

/** One note after another: +beat+ seconds each beat. */
function line(beat: number, melody: Line): Note[] {
  let at = 0;
  return melody.map(([pitch, beats]) => {
    const note = { at, for: beats * beat, pitch };
    at += beats * beat;
    return note;
  });
}

/** A melody over a deep note at each of its +bars+ (in beats), and a chord held under its last note. */
function arranged(instrument: Instrument, beat: number, melody: Line, bars: readonly (readonly [beat: number, pitch: number])[], chord: readonly number[]): Tune {
  const notes = line(beat, melody);
  const last = notes[notes.length - 1];
  return { parts: [
    { instrument, loud: 1, notes },
    { instrument: BASS, loud: 0.8, notes: bars.map(([on, pitch]) => ({ at: on * beat, for: beat * 2, pitch })) },
    { instrument: CHOIR, loud: 0.4, notes: chord.map((pitch) => ({ ...last, pitch })) },
  ] };
}

const BELL: Instrument = { name: "bell", wave: "sine", partials: [[1, 0.7], [2.01, 0.35], [2.98, 0.22], [5.4, 0.08]], attack: 0.004, decay: 1.8, vibrato: [0, 0], tone: 6000 };

/** The temple stairs' bells, by their notes (a map object's note). */
const BELLS: Readonly<Record<string, number>> = { soleil: 76, lune: 69, etoile: 81 };
export const chime = (note: string): Tune => ({ parts: [{ instrument: BELL, loud: 1, notes: [{ at: 0, for: 1.6, pitch: BELLS[note] ?? 72 }] }] });

// Our own little melodies, each in a scale of its music: a waltz's turn, a
// bright rāga's rise, and a koto's five-note scale. In the middle of the
// keyboard, where a small speaker still sounds warm.
const WALTZ: Line = [[55, 1], [60, 1], [64, 1], [67, 2], [64, 1], [72, 6]];
const RAGA: Line = [[57, 1], [62, 1], [66, 1], [69, 2], [66, 1], [74, 6]];
const GOTONSHI: Line = [[57, 1], [62, 1], [64, 1], [69, 2], [66, 1], [74, 6]];
const rāga = (instrument: Instrument): Tune => arranged(instrument, 0.17, RAGA, [[0, 38], [3, 45], [6, 38]], [50, 57, 62, 66]);

const LARGE: Readonly<Record<LanguageCode, Tune>> = {
  fr: arranged(ACCORDION, 0.17, WALTZ, [[0, 36], [3, 43], [6, 36]], [48, 55, 60, 64]),
  hi: rāga(BANSURI),
  pi: rāga(VINA),
  sa: rāga(VINA),
  ja: arranged(KOTO, 0.16, GOTONSHI, [[0, 38], [3, 45], [6, 38]], [50, 57, 62, 64]),
};

/** The big fanfare, for a quest finished or something great (isGreat) in +language+, on an instrument of its music. Under three seconds. */
export const fanfare = (language: LanguageCode): Tune => LARGE[language];

const small = ({ parts }: Tune, melody: Line, low: number): Tune => arranged(parts[0].instrument, 0.12, melody, [[0, low]], []);

const SMALL: Readonly<Record<LanguageCode, Tune>> = {
  fr: small(LARGE.fr, [[60, 1], [64, 1], [67, 3]], 48),
  hi: small(LARGE.hi, [[62, 1], [66, 1], [69, 3]], 50),
  pi: small(LARGE.pi, [[62, 1], [66, 1], [69, 3]], 50),
  sa: small(LARGE.sa, [[62, 1], [66, 1], [69, 3]], 50),
  ja: small(LARGE.ja, [[62, 1], [64, 1], [69, 3]], 50),
};

/** The small one, on the same instrument: a step of a quest done, or something put in your bag. */
export const smallFanfare = (language: LanguageCode): Tune => SMALL[language];

/** Whether +outcome+ deserves the big fanfare: a quest finished, a magic word learnt, or a weapon to fight with. */
export const isGreat = (outcome: Pick<QuestOutcome, "done" | "name" | "given">): boolean =>
  (outcome.done && outcome.name !== null) || outcome.given.some((item) => item.spell === true || item.weapon !== undefined);

export const hertz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

export const lasts = (tune: Tune): number =>
  Math.max(...tune.parts.flatMap(({ instrument, notes }) => notes.map((n) => n.at + Math.max(n.for, instrument.decay ?? 0.15))));
