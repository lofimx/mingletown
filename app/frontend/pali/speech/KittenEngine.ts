import { isIndic, type LanguageCode } from "../core/Languages";
import { readNpz } from "./core/Npz";
import type { EngineInfo } from "./core/Registry";
import { chunks, joined, kittenSpec, styleVector, tokens, trimmed } from "./core/StyleTts";
import { encodeWav } from "./core/Wav";
import { Cancelled, type Fetcher, type Ort, type OrtSession, type SpeakRequest, type Speech, type TtsEngine, type Voice } from "./types";

export interface KittenSettings {
  /** One model for every language, or one each (hi, fr, ...: a voicesKey). */
  model: string | Readonly<Record<string, string>>;
  voices: Readonly<Record<string, string>>;
  /** The voice to use for one this model lacks (people are cast by name). */
  stand_ins?: Readonly<Record<string, string>>;
  vocab: string;
  config: string;
}

const SAMPLE_RATE = 24000;
const GAP = Math.round(0.15 * SAMPLE_RATE);

/** Whose voices speak +code+: the Hindi ones speak Pali and Sanskrit too. */
const voicesKey = (code: LanguageCode): string => (isIndic(code) ? "hi" : code);

/**
 * Kitten TTS 2 (nano, pico, mini) on onnxruntime, fed our phonemes through
 * its vocab, never its own front end. Each file is fetched when a language
 * first needs it; Mini's one model serves them all.
 */
export class KittenEngine implements TtsEngine {
  private readonly files = new Map<string, Promise<unknown>>();

  constructor(readonly info: EngineInfo, private readonly base: string, private readonly settings: KittenSettings,
    private readonly ort: () => Promise<Ort>, private readonly fetch: Fetcher) {}

  /** A file, read by +read+ once and kept (unless it fails). */
  private file<T>(name: string, read: (bytes: ArrayBuffer) => T | Promise<T>): Promise<T> {
    let file = this.files.get(name) as Promise<T> | undefined;
    if (!file) {
      file = this.fetch(this.base + name).then(read);
      this.files.set(name, file);
      file.catch(() => this.files.delete(name));
    }
    return file;
  }

  /** The voices come from the small config.json; the model loads on first speech. */
  async voices(language: LanguageCode): Promise<Voice[]> {
    const config = await this.file(this.settings.config, (bytes) => json(bytes) as { voices?: Record<string, { key: string; name: string; description: string }[]> });
    return (config.voices?.[voicesKey(language)] ?? []).map((v) => ({ id: v.key, label: `${v.name} (${v.description})` }));
  }

  private session(key: string): Promise<OrtSession> {
    const { model } = this.settings;
    return this.file(typeof model === "string" ? model : model[key], async (bytes) => (await this.ort()).InferenceSession.create(new Uint8Array(bytes)));
  }

  async speak(request: SpeakRequest, wanted: () => boolean = () => true): Promise<Speech> {
    const started = performance.now();
    const key = voicesKey(request.language);
    const [session, vocab, packs, voices, { Tensor }] = await Promise.all([
      this.session(key), this.file(this.settings.vocab, (bytes) => json(bytes) as Record<string, number>),
      this.file(this.settings.voices[key], readNpz), this.voices(request.language), this.ort(),
    ]);
    const pack = packs.get(request.voice) ?? packs.get(this.settings.stand_ins?.[request.voice] ?? "") ?? packs.get(voices[0]?.id ?? "");
    if (!pack) throw new Error(`no voice ${request.voice}`);
    const spec = kittenSpec(vocab);
    const dropped = new Set<string>();
    const parts: Float32Array[] = [];
    for (const chunk of chunks(request.phonemes, spec.maxPhonemes)) {
      await new Promise((resolve) => setTimeout(resolve)); // a moment for "never mind" to arrive
      if (!wanted()) throw new Cancelled();
      const t = tokens(chunk, spec);
      t.dropped.forEach((d) => dropped.add(d));
      const style = styleVector(pack.data, pack.shape[1], spec.styleRow(t.ids.length - spec.start.length - spec.end.length));
      const out = await session.run({
        input_ids: new Tensor("int64", BigInt64Array.from(t.ids.map(BigInt)), [1, t.ids.length]),
        style: new Tensor("float32", Float32Array.from(style), [1, style.length]),
        speed: new Tensor("float32", Float32Array.from([request.speed]), [1]),
      });
      const wav = out[session.outputNames[0]].data as Float32Array;
      const durations = [...(out[session.outputNames[1]].data as BigInt64Array)].map(Number);
      parts.push(trimmed(wav, durations));
    }
    const audio = new Blob([encodeWav(joined(parts, GAP), SAMPLE_RATE)], { type: "audio/wav" });
    return { audio, dropped: [...dropped], ms: Math.round(performance.now() - started) };
  }
}

const json = (bytes: ArrayBuffer): unknown => JSON.parse(new TextDecoder().decode(bytes));
