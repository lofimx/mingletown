import type { LanguageCode } from "../core/Languages";
import { piperIds, type PhonemeIdMap } from "./core/Piper";
import type { EngineInfo } from "./core/Registry";
import { chunks, joined } from "./core/StyleTts";
import { encodeWav } from "./core/Wav";
import { once } from "./onnx";
import type { Fetcher, Ort, OrtSession, SpeakRequest, Speech, TtsEngine, Voice } from "./types";

export interface PiperSettings {
  voice_files: Record<string, string>;
}

interface PiperConfig {
  audio: { sample_rate: number };
  inference?: { noise_scale?: number; length_scale?: number; noise_w?: number };
  phoneme_id_map: PhonemeIdMap;
}

/**
 * Piper (VITS) voices on onnxruntime, fed our phonemes: the approach
 * dhammagift/pali-tts tuned by ear for the Hindi ones. Lab only: the Hindi
 * voices' datasets are non-commercial.
 */
export class PiperEngine implements TtsEngine {
  private readonly loaded = new Map<string, () => Promise<{ session: OrtSession; config: PiperConfig }>>();

  constructor(readonly info: EngineInfo, private readonly base: string, private readonly settings: PiperSettings, private readonly ort: () => Promise<Ort>, private readonly fetch: Fetcher) {}

  async voices(_language: LanguageCode): Promise<Voice[]> {
    return Object.keys(this.settings.voice_files).map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1) }));
  }

  private voice(id: string) {
    const name = this.settings.voice_files[id] ?? Object.values(this.settings.voice_files)[0];
    if (!this.loaded.has(name)) {
      this.loaded.set(name, once(async () => {
        const [module, model, config] = await Promise.all([this.ort(), this.fetch(`${this.base}${name}.onnx`), this.fetch(`${this.base}${name}.onnx.json`)]);
        return { session: await module.InferenceSession.create(new Uint8Array(model)), config: JSON.parse(new TextDecoder().decode(config)) as PiperConfig };
      }));
    }
    return this.loaded.get(name)!();
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    const started = performance.now();
    const [{ session, config }, { Tensor }] = await Promise.all([this.voice(request.voice), this.ort()]);
    const inference = config.inference ?? {};
    const rate = config.audio.sample_rate;
    const dropped = new Set<string>();
    const parts: Float32Array[] = [];
    for (const sentence of chunks(request.phonemes, 300)) { // sentence by sentence: VITS degrades on long inputs
      const { ids, dropped: lacking } = piperIds(sentence, config.phoneme_id_map);
      lacking.forEach((d) => dropped.add(d));
      const feeds: Record<string, unknown> = {
        input: new Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
        input_lengths: new Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
        scales: new Tensor("float32", Float32Array.from([inference.noise_scale ?? 0.667, (inference.length_scale ?? 1) / request.speed, inference.noise_w ?? 0.8]), [3]),
      };
      if (session.inputNames.includes("sid")) feeds.sid = new Tensor("int64", BigInt64Array.from([0n]), [1]);
      const out = await session.run(feeds);
      parts.push(Float32Array.from(out[session.outputNames[0]].data as Float32Array));
    }
    const audio = new Blob([encodeWav(joined(parts, Math.round(0.3 * rate)), rate)], { type: "audio/wav" });
    return { audio, dropped: [...dropped], ms: Math.round(performance.now() - started) };
  }
}
