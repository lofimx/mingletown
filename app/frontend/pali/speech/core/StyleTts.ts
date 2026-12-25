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
 * One chunk's audio as Kitten's own inference trims it: the start pause cut
 * unless it's the first chunk, the end token's frames cut, 5 ms fades.
 */
export function trimmed(wav: Float32Array, durations: readonly number[], keepStart: boolean): Float32Array {
  const total = durations.reduce((a, b) => a + b, 0);
  const perFrame = Math.max(1, Math.round(wav.length / Math.max(total, 1)));
  const lead = keepStart ? 0 : Math.max(0, durations[0] - 1) * perFrame;
  const trail = Math.max(0, durations[durations.length - 1] - 1) * perFrame;
  const out = Float32Array.from(lead + trail + perFrame < wav.length ? wav.subarray(lead, wav.length - trail) : wav, (x) => Math.max(-1, Math.min(1, x)));
  const fade = Math.min(120, Math.floor(out.length / 8));
  for (let i = 0; i < fade; i++) {
    out[i] *= i / (fade - 1 || 1);
    out[out.length - 1 - i] *= i / (fade - 1 || 1);
  }
  return out;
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
