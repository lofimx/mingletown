import { describe, expect, it, vi } from "vitest";
import { RemoteEngine, serve, type CancellableEngine, type Port } from "./EngineWorker";
import type { EngineInfo } from "./core/Registry";
import { Cancelled, type SpeakRequest, type Speech } from "./types";

/** Two ports joined back to back, delivering later, as a worker's do. */
function channel(): [Port, Port] {
  const make = (): Port => ({ onmessage: null, postMessage: () => {} });
  const [page, worker] = [make(), make()];
  const join = (from: Port, to: Port) => (from.postMessage = (data) => setTimeout(() => to.onmessage?.({ data } as MessageEvent)));
  join(page, worker);
  join(worker, page);
  return [page, worker];
}

const INFO = { id: "kitten-mini" } as EngineInfo;
const line = (text: string) => ({ text }) as SpeakRequest;
const speech = (ms: number): Speech => ({ audio: null, dropped: [], ms });
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function remote(engine: Partial<CancellableEngine>) {
  const [page, worker] = channel();
  serve(worker, { voices: async () => [], speak: async () => speech(0), ...engine });
  return new RemoteEngine(INFO, () => page);
}

describe("an engine in a worker", () => {
  it("answers as the engine does, errors too", async () => {
    const engine = remote({ voices: async (l) => [{ id: l, label: l }], speak: async ({ text }) => { if (text === "?") throw new Error("no voice"); return speech(7); } });
    expect(await engine.voices("fr")).toEqual([{ id: "fr", label: "fr" }]);
    expect((await engine.speak(line("a"))).ms).toBe(7);
    await expect(engine.speak(line("?"))).rejects.toThrow("no voice");
  });

  it("makes one line at a time", async () => {
    let making = 0;
    const engine = remote({ speak: async () => { expect(++making).toBe(1); await later(5); making--; return speech(1); } });
    await Promise.all([engine.speak(line("a")), engine.speak(line("b"))]);
  });

  it("drops the lines cancelled, being made or waiting, and makes the next", async () => {
    const said: string[] = [];
    const engine = remote({ speak: async ({ text }, wanted) => { said.push(text); await later(10); if (!wanted()) throw new Cancelled(); return speech(1); } });
    const old = [engine.speak(line("a")), engine.speak(line("b"))].map((s) => expect(s).rejects.toBeInstanceOf(Cancelled));
    await later(5);
    engine.cancel();
    expect((await engine.speak(line("c"))).ms).toBe(1);
    await Promise.all(old);
    expect(said).toEqual(["a", "c"]);
  });

  it("fails what was asked if the worker dies, and starts another for the next line", async () => {
    let die = (_: string) => {};
    const open = vi.fn((failed: (why: string) => void) => {
      die = failed;
      const [page, worker] = channel();
      if (open.mock.calls.length > 1) serve(worker, { voices: async () => [], speak: async () => speech(3) });
      return page;
    });
    const engine = new RemoteEngine(INFO, open);
    const lost = expect(engine.speak(line("a"))).rejects.toThrow("out of memory");
    die("out of memory");
    await lost;
    expect((await engine.speak(line("b"))).ms).toBe(3);
  });
});
