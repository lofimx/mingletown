import type { LanguageCode } from "../core/Languages";
import type { EngineInfo } from "./core/Registry";
import { textFor, type SpeakRequest, type Speech, type TtsEngine, type Voice } from "./types";

export interface CloudTtsModel {
  id: string;
  name: string;
  voices: string[];
  speed: [number, number] | null;
  instructions: boolean;
}

/** A cloud TTS model on OpenRouter, through our server (which keeps the key and caches lines). */
export class CloudTtsEngine implements TtsEngine {
  constructor(readonly info: EngineInfo, private readonly model: CloudTtsModel, private readonly url: string, private readonly csrf: string) {}

  async voices(_language: LanguageCode): Promise<Voice[]> {
    return this.model.voices.map((id) => ({ id, label: id }));
  }

  async speak(request: SpeakRequest): Promise<Speech> {
    const started = performance.now();
    const body = new FormData();
    body.set("model", this.model.id);
    body.set("language", request.language);
    body.set("text", textFor(request));
    if (request.voice) body.set("voice", request.voice);
    if (request.speed !== 1) body.set("speed", String(request.speed));
    if (request.instructions) body.set("instructions", request.instructions);
    const response = await fetch(this.url, { method: "POST", body, headers: { "X-CSRF-Token": this.csrf } });
    if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? `${response.status}`);
    return { audio: await response.blob(), dropped: [], ms: Math.round(performance.now() - started), cached: response.headers.get("X-Pali-Cached") === "true" };
  }
}
