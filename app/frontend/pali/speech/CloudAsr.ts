import type { LanguageCode } from "../core/Languages";

export interface Heard {
  text: string;
  seconds: number | null;
  cost: number | null;
  ms: number;
  /** Hints the model refused, and went without (keyterms, language, prompt). */
  dropped: string[];
}

export interface Transcription {
  heard: Heard;
  /** What was heard, as canonical text (Devanagari read as Latin). */
  canonical: string;
  cleaned: { text: string; changed: boolean } | null;
  /** Why the clean-up failed, if it did (what was heard still stands). */
  cleanup_error: string | null;
}

export interface TranscribeRequest {
  engine: string; // "stt:<model>", "chat:<model>" or "local"
  language: LanguageCode;
  wav: Blob;
  expected: string;
  known: string;
  /** Send expected and known to the recogniser as a hint (else they're only for scoring). */
  hint: boolean;
  cleanup: boolean;
}

/** Recognisers run on the server (cloud models, a local ASR server): send the clip, get what was heard. */
export async function transcribe(url: string, csrf: string, request: TranscribeRequest): Promise<Transcription> {
  const body = new FormData();
  body.set("engine", request.engine);
  body.set("language", request.language);
  body.set("audio", request.wav, "clip.wav");
  body.set("expected", request.expected);
  body.set("known", request.known);
  if (request.hint) body.set("hint", "1");
  if (request.cleanup) body.set("cleanup", "1");
  const response = await fetch(url, { method: "POST", body, headers: { "X-CSRF-Token": csrf } });
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error((json as { error?: string } | null)?.error ?? `${response.status}`);
  return json as Transcription;
}
