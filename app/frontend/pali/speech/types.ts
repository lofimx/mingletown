import type { LanguageCode } from "../core/Languages";
import type { EngineInfo, Feed } from "./core/Registry";

export interface Voice {
  id: string;
  label: string;
}

/** One line to say, in every form an engine might take. */
export interface SpeakRequest {
  language: LanguageCode;
  /** Whose device voices to prefer: fr-CA, hi-IN. */
  locale: string;
  /** Canonical text; the two below are Pali, Sanskrit and Hindi's. */
  text: string;
  latin: string;
  devanagari: string;
  phonemes: string;
  feed: Feed;
  voice: string;
  speed: number;
  instructions?: string;
}

/** What an engine made: audio to play and download (or none, when the device spoke it itself). */
export interface Speech {
  audio: Blob | null;
  dropped: string[];
  ms: number;
  cached?: boolean;
}

export interface TtsEngine {
  info: EngineInfo;
  voices(language: LanguageCode): Promise<Voice[]>;
  speak(request: SpeakRequest): Promise<Speech>;
  /** Never mind what was asked for: it rejects with Cancelled as soon as it can. */
  cancel?(): void;
}

export class Cancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

/** Fetches a model file's bytes. */
export type Fetcher = (url: string) => Promise<ArrayBuffer>;

/** The part of onnxruntime-web the engines use (injected, so Node can run them too). */
export interface OrtSession {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: unknown; dims: readonly number[] }>>;
}

export interface Ort {
  InferenceSession: { create(model: Uint8Array | ArrayBuffer, options?: object): Promise<OrtSession> };
  Tensor: new (type: string, data: unknown, dims: readonly number[]) => unknown;
}

export const textFor = (r: SpeakRequest) => ({ devanagari: r.devanagari, latin: r.latin, text: r.text, phonemes: r.phonemes })[r.feed];
