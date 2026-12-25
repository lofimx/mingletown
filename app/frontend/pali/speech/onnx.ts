import type { Fetcher, Ort } from "./types";

/**
 * onnxruntime-web, loaded only when an engine first speaks, running its
 * single-threaded SIMD wasm from our own server (script/pali/import_speech.sh
 * copies it to /pali/speech/ort/): no CDN, no cross-origin isolation needed.
 */
let ort: Promise<Ort> | null = null;

export function loadOrt(): Promise<Ort> {
  ort ??= import("onnxruntime-web/wasm").then((module) => {
    module.env.wasm.wasmPaths = "/pali/speech/ort/";
    module.env.wasm.numThreads = 1;
    return module as unknown as Ort;
  });
  return ort;
}

/** Model files, kept by the browser's HTTP cache. */
export const fetchFile: Fetcher = async (url) => {
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
};

/** Runs the first call once and shares its promise (model files, sessions). */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | null = null;
  return () => {
    value ??= load().catch((error) => {
      value = null;
      throw error;
    });
    return value;
  };
}
