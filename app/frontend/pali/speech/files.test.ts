import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { FILES_VERSION, keptFetcher } from "./files";

const URL = "/pali/speech/kitten-mini/model.onnx";
const bytes = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)];

/** Just enough CacheStorage: caches of url → bytes. */
function storage(full = false) {
  const kept = new Map<string, Map<string, ArrayBuffer>>();
  return {
    kept,
    keys: async () => [...kept.keys()],
    delete: async (name: string) => kept.delete(name),
    open: async (name: string) => {
      if (!kept.has(name)) kept.set(name, new Map());
      const files = kept.get(name)!;
      return {
        match: async (url: string) => (files.has(url) ? new Response(files.get(url)) : undefined),
        put: async (url: string, response: Response) => {
          if (full) throw new DOMException("full", "QuotaExceededError");
          files.set(url, await response.arrayBuffer());
        },
      };
    },
  };
}

const served = (status = 200) => vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status }));
const using = (s: ReturnType<typeof storage>) => s as unknown as CacheStorage;

describe("keptFetcher", () => {
  it("downloads a file once, and keeps it for later visits", async () => {
    const [store, fetch] = [storage(), served()];
    expect(bytes(await keptFetcher(using(store), fetch, "1")(URL))).toEqual([1, 2, 3]);
    expect(bytes(await keptFetcher(using(store), fetch, "1")(URL))).toEqual([1, 2, 3]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("forgets an older version's files, and leaves other caches alone", async () => {
    const [store, fetch] = [storage(), served()];
    await store.open("someone-elses");
    await keptFetcher(using(store), fetch, "1")(URL);
    await keptFetcher(using(store), fetch, "2")(URL);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(await store.keys()).toEqual(["someone-elses", "pali-speech-2"]);
  });

  it("still loads the file where nothing can be kept: no storage, or a full one", async () => {
    expect(bytes(await keptFetcher(undefined, served(), "1")(URL))).toEqual([1, 2, 3]);
    expect(bytes(await keptFetcher(using(storage(true)), served(), "1")(URL))).toEqual([1, 2, 3]);
  });

  it("doesn't keep an error", async () => {
    const store = storage();
    await expect(keptFetcher(using(store), served(404), "1")(URL)).rejects.toThrow("404");
    expect(store.kept.get("pali-speech-1")?.size).toBe(0);
  });

  it("has a version that follows the pinned checksums", () => {
    const pins = readFileSync("script/pali/import_speech.sh", "utf8").match(/\b[0-9a-f]{64}\b/g) ?? [];
    expect(pins.length).toBeGreaterThan(10);
    expect(FILES_VERSION, "import_speech.sh's pins changed: set FILES_VERSION to this").toBe(createHash("sha256").update(pins.join()).digest("hex").slice(0, 8));
  });
});
