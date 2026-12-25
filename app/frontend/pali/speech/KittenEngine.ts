import type { LanguageCode } from "../core/Script";
import { readNpz } from "./core/Npz";
import type { EngineInfo } from "./core/Registry";
import { chunks, joined, kittenSpec, styleVector, tokens, trimmed } from "./core/StyleTts";
import { encodeWav } from "./core/Wav";
import { once } from "./onnx";
import type { Fetcher, Ort, OrtSession, SpeakRequest, Speech, TtsEngine, Voice } from "./types";

export interface KittenSettings {
  model: string;
  voices: string;
  vocab: string;
  config: string;
}

const SAMPLE_RATE = 24000;
const GAP = Math.round(0.15 * SAMPLE_RATE);

/**
 * Kitten TTS 2 (nano, pico, mini) on onnxruntime: its Hindi model fed our
 * phonemes through its vocab, never its own espeak front end.
 */
export class KittenEngine implements TtsEngine {
  private readonly voiceList: () => Promise<Voice[]>;
  private readonly model: () => Promise<{ session: OrtSession; vocab: Record<string, number>; packs: ReturnType<typeof readNpz> }>;

  constructor(readonly info: EngineInfo, base: string, settings: KittenSettings, private readonly ort: () => Promise<Ort>, fetch: Fetcher) {
    // The voices come from the small config.json; the model loads on first speech.
    this.voiceList = once(async () => {
      const json = JSON.parse(new TextDecoder().decode(await fetch(base + settings.config))) as { voices?: Record<string, { key: string; name: string; description: string }[]> };
      return (json.voices?.hi ?? []).map((v) => ({ id: v.key, label: `${v.name} (${v.description})` }));
    });
    this.model = once(async () => {
      const [module, model, packs, vocab] = await Promise.all([ort(), fetch(base + settings.model), fetch(base + settings.voices), fetch(base + settings.vocab)]);
      return { session: await module.InferenceSession.create(new Uint8Array(model)), vocab: JSON.parse(new TextDecoder().decode(vocab)), packs: readNpz(packs) };
    });
  }

  voices(_language: LanguageCode): Promise<Voice[]> {
    return this.voiceList();
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    const started = performance.now();
    const [{ session, vocab, packs }, voices, { Tensor }] = await Promise.all([this.model(), this.voiceList(), this.ort()]);
    const pack = packs.get(request.voice) ?? packs.get(voices[0]?.id ?? "");
    if (!pack) throw new Error(`no voice ${request.voice}`);
    const spec = kittenSpec(vocab);
    const dropped = new Set<string>();
    const parts: Float32Array[] = [];
    for (const [i, chunk] of chunks(request.phonemes, spec.maxPhonemes).entries()) {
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
      parts.push(trimmed(wav, durations, i === 0));
    }
    const audio = new Blob([encodeWav(joined(parts, GAP), SAMPLE_RATE)], { type: "audio/wav" });
    return { audio, dropped: [...dropped], ms: Math.round(performance.now() - started) };
  }
}
