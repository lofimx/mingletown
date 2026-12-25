import type { Fetcher } from "./types";

/** Changes with script/pali/import_speech.sh's pinned checksums (files.test.ts says to what). */
export const FILES_VERSION = "28c8f5cf";

const PREFIX = "pali-speech-";

/**
 * Fetches the engines' files, up to 50 MB each, keeping them in Cache
 * Storage: localStorage holds only about 5 MB of text, and the HTTP cache
 * drops big files when it likes. A new +version+ drops the old one's files.
 * Where they can't be kept (no secure context, or a full disk) they're
 * just fetched.
 */
export function keptFetcher(storage: CacheStorage | undefined, fetch: typeof globalThis.fetch, version: string): Fetcher {
  const name = PREFIX + version;
  let opened: Promise<Cache | null> | null = null;
  const open = async (): Promise<Cache | null> => {
    if (!storage) return null;
    try {
      const old = (await storage.keys()).filter((key) => key.startsWith(PREFIX) && key !== name);
      await Promise.all(old.map((key) => storage.delete(key)));
      return await storage.open(name);
    } catch {
      return null;
    }
  };
  return async (url) => {
    const cache = await (opened ??= open());
    const kept = await cache?.match(url).catch(() => undefined);
    if (kept) return kept.arrayBuffer();
    const response = await fetch(url, { cache: "no-cache" }); // the HTTP cache's copy only if it's still current
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const file = await response.arrayBuffer();
    await cache?.put(url, new Response(file)).catch((error) => console.warn("[Pali] couldn't keep a voice's file", error));
    return file;
  };
}

export const fetchFile: Fetcher = keptFetcher(globalThis.caches, (...args) => globalThis.fetch(...args), FILES_VERSION);
