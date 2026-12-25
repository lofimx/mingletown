/**
 * Phonemes → model input for the StyleTTS-family voices (Kitten TTS 2,
 * Kokoro): token ids from the model's vocab, and the row of the voice pack
 * that matches the input's length. Everything the model can't say is folded
 * onto the nearest symbol it can, or dropped (and reported).
 */
export interface StyleTtsSpec {
  vocab: Record<string, number>;
  /** Tokens around each chunk's phonemes. */
  start: number[];
  end: number[];
  /** Symbols (or sequences) the model lacks → what to say instead. Applied after NFD. */
  folds: Record<string, string>;
  /** The voice-pack row for a chunk of `ids` phoneme tokens. */
  styleRow(ids: number): number;
  /** Longest chunk, in phonemes. */
  maxPhonemes: number;
}

export interface Tokens {
  ids: number[];
  dropped: string[];
}

/**
 * Kitten TTS 2 (nano, pico, mini), as its own inference does it: [0] + ids +
 * [10, 0], "(" ")" read as ",", the row of the full token count less one.
 * ɭ (Pali ḷ, Hindi ळ) isn't in the vocab: Kitten's trainer folds it to l.
 */
export function kittenSpec(vocab: Record<string, number>): StyleTtsSpec {
  return {
    vocab,
    start: [0],
    end: [10, 0],
    folds: { "ɭ": "l", "(": ",", ")": "," },
    styleRow: (ids) => ids + 3 - 1,
    maxPhonemes: 350,
  };
}

/** Kokoro-82M: [0] + ids + [0], the row of the phoneme count (at most 509). */
export function kokoroSpec(vocab: Record<string, number>): StyleTtsSpec {
  return {
    vocab,
    start: [0],
    end: [0],
    folds: { "ɭ": "l" },
    styleRow: (ids) => Math.min(ids, 509),
    maxPhonemes: 500,
  };
}

function fold(phonemes: string, folds: Record<string, string>): string {
  let out = phonemes.normalize("NFD");
  for (const [from, to] of Object.entries(folds).sort((a, b) => b[0].length - a[0].length)) out = out.split(from).join(to);
  return out;
}

export function tokens(phonemes: string, spec: StyleTtsSpec): Tokens {
  const ids: number[] = [];
  const dropped = new Set<string>();
  for (const ch of fold(phonemes, spec.folds)) {
    const id = spec.vocab[ch];
    if (id === undefined) dropped.add(ch);
    else ids.push(id);
  }
  return { ids: [...spec.start, ...ids, ...spec.end], dropped: [...dropped] };
}

/** One row of a [rows, dim] voice pack. */
export function styleVector(pack: Float32Array, dim: number, row: number): Float32Array {
  const rows = pack.length / dim;
  const r = Math.max(0, Math.min(row, rows - 1));
  return pack.subarray(r * dim, (r + 1) * dim);
}

/** Splits long phoneme strings at sentence ends, then at spaces, into chunks of at most `max`. */
export function chunks(phonemes: string, max: number): string[] {
  const out: string[] = [];
  for (const sentence of phonemes.split(/(?<=[.!?…।])\s+/)) {
    let rest = sentence.trim();
    while (rest.length > max) {
      const cut = rest.slice(0, max + 1).lastIndexOf(" "); // a space just past the limit still ends a chunk
      const at = cut > 0 ? cut : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/**
 * One chunk's audio: the start pause cut, the end token's frames cut, 5 ms
 * fades. Kitten's own inference keeps the first chunk's pause, but the French
 * voices hum through most of theirs ("ehhh", 0.6 s); and it cuts the others
 * where the durations say, up to 100 ms into the first word. So every chunk
 * starts at its pause's quietest moment, which is just before the word.
 */
export function trimmed(wav: Float32Array, durations: readonly number[]): Float32Array {
  const total = durations.reduce((a, b) => a + b, 0);
  const perFrame = Math.max(1, Math.round(wav.length / Math.max(total, 1)));
  const lead = quietest(wav, Math.min(durations[0] * perFrame, wav.length));
  const trail = Math.max(0, durations[durations.length - 1] - 1) * perFrame;
  const out = Float32Array.from(lead + trail + perFrame < wav.length ? wav.subarray(lead, wav.length - trail) : wav, (x) => Math.max(-1, Math.min(1, x)));
  const fade = Math.min(120, Math.floor(out.length / 8));
  for (let i = 0; i < fade; i++) {
    out[i] *= i / (fade - 1 || 1);
    out[out.length - 1 - i] *= i / (fade - 1 || 1);
  }
  return out;
}

const WINDOW = 240; // 10 ms

/** Where the start pause (up to +end+) is quietest, past its own silent start: the sample a quiet 10 ms begins at. */
function quietest(wav: Float32Array, end: number): number {
  let at = 0;
  let least = Infinity;
  for (let i = Math.floor(end * 0.4); i + WINDOW <= end; i += WINDOW / 2) {
    const power = wav.subarray(i, i + WINDOW).reduce((sum, x) => sum + x * x, 0);
    if (power <= least) [at, least] = [i, power]; // the latest of equals
  }
  return at;
}

/** Chunks joined with a pause between them. */
export function joined(parts: readonly Float32Array[], gap: number): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0) + gap * Math.max(0, parts.length - 1));
  let at = 0;
  parts.forEach((p, i) => {
    out.set(p, at);
    at += p.length + (i < parts.length - 1 ? gap : 0);
  });
  return out;
}
