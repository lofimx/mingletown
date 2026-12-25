import type { Espeak } from "./core/FrenchPhonemes";
import { fetchFile } from "./files";
import { once } from "./onnx";

/**
 * espeak-ng (GPL-3.0) compiled to WebAssembly, with only its French data
 * (script/pali/import_speech.sh packs it into /pali/speech/espeak/), loaded
 * when French is first spoken. The build reads its data from one 24 MB image
 * of every language's files: only French's are fetched (about 700 KB) and put
 * back where they were in it.
 */
const BASE = "/pali/speech/espeak/";

export interface PackedData {
  /** The whole image's size, and where each packed piece goes in it, in order. */
  readonly size: number;
  readonly pieces: readonly { readonly start: number; readonly length: number }[];
}

interface Worker {
  set_voice(name: string): number;
  synthesize_ipa(text: string): { ipa: string };
}

interface EspeakModule {
  eSpeakNGWorker: new () => Worker;
}

type Load = (options: { getPreloadedPackage: () => ArrayBuffer }) => Promise<EspeakModule>;

export function unpacked(data: ArrayBuffer, { size, pieces }: PackedData): ArrayBuffer {
  const image = new Uint8Array(size);
  let at = 0;
  for (const { start, length } of pieces) {
    image.set(new Uint8Array(data, at, length), start);
    at += length;
  }
  return image.buffer;
}

export async function startEspeak(load: Load, data: ArrayBuffer, packed: PackedData): Promise<Espeak> {
  const module = await load({ getPreloadedPackage: () => unpacked(data, packed) });
  const worker = new module.eSpeakNGWorker();
  if (worker.set_voice("roa/fr") !== 0) throw new Error("espeak-ng has no French");
  return (text) => worker.synthesize_ipa(text).ipa;
}

export const loadEspeak: () => Promise<Espeak> = once(async () => {
  const [module, data, index] = await Promise.all([
    import(/* @vite-ignore */ `${BASE}espeak-ng.js`) as Promise<{ default: Load }>,
    fetchFile(`${BASE}fr.data`),
    fetchFile(`${BASE}fr.json`),
  ]);
  return startEspeak(module.default, data, JSON.parse(new TextDecoder().decode(index)) as PackedData);
});
