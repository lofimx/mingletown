// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";

const recorder = vi.hoisted(() => ({ recording: false, start: vi.fn(), take: vi.fn(), cancel: vi.fn(), hold: vi.fn(), release: vi.fn() }));
vi.mock("./Recorder", () => ({ ASR_RATE: 16000, Recorder: vi.fn(function () { return recorder; }), wavOf: (samples: Float32Array) => new Blob([samples.slice().buffer]) }));

import { Ears, KEEP_KEY } from "./Ears";

const VOICE = Float32Array.from({ length: 32000 }, (_, i) => (i > 8000 && i < 16000 ? 0.2 * Math.sin(i / 3) : 0));
const requests: { url: string; body: FormData }[] = [];
let answer: { ok: boolean; status?: number; json: () => Promise<unknown> };
const ears = () => new Ears({ url: "/hearings", keepUrl: "/recordings", csrf: "t", maxSeconds: 15 }, { source: "conversation", language: "fr" });
const kept = () => requests.filter((r) => r.url === "/recordings").map(({ body }) => ({ outcome: body.get("outcome"), expected: body.get("expected"), hearing: body.get("hearing_id"), ...JSON.parse(String(body.get("telemetry"))) }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  requests.length = 0;
  answer = { ok: true, json: async () => ({ canonical: "bonjour luc", id: 7 }) };
  vi.stubGlobal("fetch", vi.fn(async (url: string, { body }: { body: FormData }) => (requests.push({ url, body }), url === "/hearings" ? answer : { ok: true })));
  recorder.start.mockImplementation(async (level: (l: number, ms: number) => void) => {
    recorder.recording = true;
    level(0.1, 50);
    return { ms: 30, warm: true, settings: {} };
  });
  recorder.take.mockImplementation(async () => ((recorder.recording = false), VOICE));
});

it("keeps the whole recording, with what was sent of it and what they were asked to say", async () => {
  const e = ears();
  await e.start(() => {}, () => {}, { source: "card", expected: "Bonjour" });
  expect(await e.hear("fr", "ga_luc")).toEqual({ canonical: "bonjour luc" });
  expect(kept()).toEqual([expect.objectContaining({ outcome: "heard", expected: "Bonjour", hearing: "7", warm: true, levels: [0.1], cut: [4000, 21600], stopped: "pressed" })]);
});

it("two presses while it opens are one, even once the recorder runs", async () => {
  const e = ears();
  const opening = e.start(() => {});
  expect(recorder.recording).toBe(true);
  expect(e.listening).toBe(false);
  await opening;
  expect(e.listening).toBe(true);
  e.cancel();
  vi.clearAllMocks();
  await Promise.all([e.start(() => {}), e.start(() => {})]);
  expect(recorder.start).toHaveBeenCalledTimes(1);
});

it("keeps what went wrong, too: no voice found, nothing recognised, an error", async () => {
  const e = ears();
  recorder.take.mockResolvedValueOnce(new Float32Array(16000));
  await e.start(() => {});
  await expect(e.hear("fr", "")).rejects.toThrow("nothing");
  answer = { ok: true, json: async () => ({ canonical: "" }) };
  await e.start(() => {});
  await expect(e.hear("fr", "")).rejects.toThrow("nothing");
  answer = { ok: false, status: 502, json: async () => ({ error: "not_heard" }) };
  await e.start(() => {});
  await expect(e.hear("fr", "")).rejects.toThrow("not_heard");
  expect(kept().map((k) => k.outcome)).toEqual(["nothing", "empty", "not_heard"]);
});

it("keeps it when it gave up waiting for a voice; not when it's cancelled", async () => {
  const e = ears();
  recorder.start.mockImplementationOnce(async (level: (l: number, ms: number) => void) => {
    recorder.recording = true;
    window.setTimeout(() => level(0, 9000), 0);
    return { ms: 30, warm: true, settings: {} };
  });
  await new Promise<void>((done) => void e.start((why) => {
    expect(why).toBe("nothing");
    e.cancel();
    done();
  }));
  await vi.waitFor(() => expect(kept()).toEqual([expect.objectContaining({ outcome: "nothing", stopped: "nothing" })]));
  await e.start(() => {});
  e.cancel();
  expect(recorder.cancel).toHaveBeenCalledTimes(1);
  expect(kept()).toHaveLength(1);
});

it("keeps nothing for whoever would rather not", async () => {
  localStorage.setItem(KEEP_KEY, "off");
  const e = ears();
  await e.start(() => {});
  await e.hear("fr", "");
  expect(requests.map((r) => r.url)).toEqual(["/hearings"]);
});
