import type { LanguageCode } from "../core/Script";
import type { EngineInfo } from "./core/Registry";
import { chunks, joined, kokoroSpec, styleVector, tokens } from "./core/StyleTts";
import { encodeWav } from "./core/Wav";
import { once } from "./onnx";
import type { Fetcher, Ort, OrtSession, SpeakRequest, Speech, TtsEngine, Voice } from "./types";

export interface KokoroSettings {
  model: string;
  tokenizer: string;
  voice_files: Record<string, string>;
}

const SAMPLE_RATE = 24000;
const LABELS: Record<string, string> = { hf_alpha: "Alpha (female)", hf_beta: "Beta (female)", hm_omega: "Omega (male)", hm_psi: "Psi (male)" };

/** Kokoro-82M on onnxruntime, fed our phonemes (lab only: 86 MB). */
export class KokoroEngine implements TtsEngine {
  private readonly model: () => Promise<{ session: OrtSession; vocab: Record<string, number> }>;
  private readonly packs = new Map<string, () => Promise<Float32Array>>();

  constructor(readonly info: EngineInfo, private readonly base: string, private readonly settings: KokoroSettings, private readonly ort: () => Promise<Ort>, private readonly fetch: Fetcher) {
    this.model = once(async () => {
      const [module, model, tokenizer] = await Promise.all([ort(), fetch(base + settings.model), fetch(base + settings.tokenizer)]);
      const vocab = (JSON.parse(new TextDecoder().decode(tokenizer)) as { model: { vocab: Record<string, number> } }).model.vocab;
      return { session: await module.InferenceSession.create(new Uint8Array(model)), vocab };
    });
  }

  async voices(_language: LanguageCode): Promise<Voice[]> {
    return Object.keys(this.settings.voice_files).map((id) => ({ id, label: LABELS[id] ?? id }));
  }

  private pack(voice: string): Promise<Float32Array> {
    const file = this.settings.voice_files[voice] ?? Object.values(this.settings.voice_files)[0];
    if (!this.packs.has(file)) this.packs.set(file, once(async () => new Float32Array(await this.fetch(this.base + file))));
    return this.packs.get(file)!();
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    const started = performance.now();
    const [{ session, vocab }, pack, { Tensor }] = await Promise.all([this.model(), this.pack(request.voice), this.ort()]);
    const spec = kokoroSpec(vocab);
    const dropped = new Set<string>();
    const parts: Float32Array[] = [];
    for (const chunk of chunks(request.phonemes, spec.maxPhonemes)) {
      const t = tokens(chunk, spec);
      t.dropped.forEach((d) => dropped.add(d));
      const style = styleVector(pack, 256, spec.styleRow(t.ids.length - 2));
      const out = await session.run({
        input_ids: new Tensor("int64", BigInt64Array.from(t.ids.map(BigInt)), [1, t.ids.length]),
        style: new Tensor("float32", Float32Array.from(style), [1, 256]),
        speed: new Tensor("float32", Float32Array.from([request.speed]), [1]),
      });
      parts.push(out[session.outputNames[0]].data as Float32Array);
    }
    const audio = new Blob([encodeWav(joined(parts, Math.round(0.15 * SAMPLE_RATE)), SAMPLE_RATE)], { type: "audio/wav" });
    return { audio, dropped: [...dropped], ms: Math.round(performance.now() - started) };
  }
}
