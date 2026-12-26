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
}

export interface Note {
  /** Seconds from the start. */
  readonly at: number;
  readonly for: number;
  /** MIDI number (69 is A4). */
  readonly pitch: number;
}

export interface Tune {
  readonly instrument: Instrument;
  readonly notes: readonly Note[];
}

const ACCORDION: Instrument = { name: "accordion", wave: "sawtooth", partials: [[1, 0.5], [1.006, 0.4], [2, 0.18]], attack: 0.03, decay: null, vibrato: [5.5, 7] };
const BANSURI: Instrument = { name: "bansuri", wave: "sine", partials: [[1, 0.8], [2, 0.16], [3, 0.05]], attack: 0.07, decay: null, vibrato: [5, 18] };
const VINA: Instrument = { name: "vīṇā", wave: "triangle", partials: [[1, 0.7], [2, 0.3], [3, 0.16]], attack: 0.006, decay: 0.9, vibrato: [6, 12] };
const KOTO: Instrument = { name: "koto", wave: "triangle", partials: [[1, 0.75], [2, 0.25], [4, 0.1]], attack: 0.004, decay: 0.7, vibrato: [0, 0] };

/** One melody line: [pitch, beats], +beat+ seconds each. */
function line(beat: number, melody: readonly (readonly [number, number])[], under: readonly number[] = []): Note[] {
  let at = 0;
  const notes = melody.map(([pitch, beats]) => {
    const note = { at, for: beats * beat, pitch };
    at += beats * beat;
    return note;
  });
  const last = notes[notes.length - 1];
  return [...notes, ...under.map((pitch) => ({ ...last, pitch }))]; // the last note is a chord
}

// Our own little melodies, each in a scale of its music: a waltz's turn, a
// bright rāga's rise, and a koto's five-note scale.
const WALTZ = line(0.16, [[67, 1], [72, 1], [76, 1], [79, 2], [76, 1], [84, 5]], [76, 79]);
const RAGA = line(0.17, [[62, 1], [66, 1], [69, 1], [71, 1], [69, 1], [74, 5]]);
const GOTONSHI = line(0.15, [[69, 1], [71, 1], [74, 1], [76, 1], [78, 1], [81, 5]], [74]);

const BELL: Instrument = { name: "bell", wave: "sine", partials: [[1, 0.7], [2.01, 0.35], [2.98, 0.22], [5.4, 0.08]], attack: 0.004, decay: 1.8, vibrato: [0, 0] };

/** The temple stairs' bells, by their notes (a map object's note). */
const BELLS: Readonly<Record<string, number>> = { soleil: 76, lune: 69, etoile: 81 };
export const chime = (note: string): Tune => ({ instrument: BELL, notes: [{ at: 0, for: 1.6, pitch: BELLS[note] ?? 72 }] });

const TUNES: Readonly<Record<LanguageCode, Tune>> = {
  fr: { instrument: ACCORDION, notes: WALTZ },
  hi: { instrument: BANSURI, notes: RAGA },
  pi: { instrument: VINA, notes: RAGA },
  sa: { instrument: VINA, notes: RAGA },
  ja: { instrument: KOTO, notes: GOTONSHI },
};

/** The happy tune for a quest finished in +language+, on an instrument of its music. Under three seconds. */
export const fanfare = (language: LanguageCode): Tune => TUNES[language];

/** Two or three quick notes up, on the same instrument: a step of a quest done. */
const STEP: Readonly<Record<LanguageCode, readonly number[]>> = { fr: [79, 84], hi: [74, 78, 81], pi: [74, 78, 81], sa: [74, 78, 81], ja: [76, 81] };
export const stepChime = (language: LanguageCode): Tune => ({
  instrument: TUNES[language].instrument, notes: STEP[language].map((pitch, i, all) => ({ at: i * 0.11, for: i === all.length - 1 ? 0.4 : 0.11, pitch })),
});

export const hertz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

export const lasts = (tune: Tune): number => Math.max(...tune.notes.map((n) => n.at + n.for)) + (tune.instrument.decay ?? 0.15);
