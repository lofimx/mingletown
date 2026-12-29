import { describe, expect, it } from "vitest";
import { loudness, Silence, spokenPart } from "./Silence";

/** Hears +parts+ ([level, seconds]) in steps of 50 ms, and says when it stops being "listening". */
function until(parts: readonly (readonly [level: number, seconds: number])[]): [state: string, seconds: number] {
  let silence = Silence.start;
  let now = 0;
  for (const [level, seconds] of parts) {
    for (let i = 0; i < seconds * 20; i++) {
      silence = silence.hear(level, (now += 50));
      if (silence.state !== "listening") return [silence.state, now / 1000];
    }
  }
  return [silence.state, now / 1000];
}

describe("knowing when someone has finished", () => {
  it("three seconds after they stop", () => {
    expect(until([[0.002, 1], [0.1, 2], [0.002, 10]])).toEqual(["finished", 6]);
  });

  it("not at a pause for thought", () => {
    expect(until([[0.1, 1], [0.002, 2.5], [0.1, 1], [0.002, 2.5]])[0]).toBe("listening");
  });

  it("nothing said: it gives up after eight", () => {
    expect(until([[0.002, 20]])).toEqual(["nothing", 8]);
  });

  it("a bump on the table isn't a word", () => {
    expect(until([[0.4, 0.1], [0.002, 20]])[0]).toBe("nothing");
  });

  it("in a noisy room, a voice still stands out, and its end is heard", () => {
    const [state, seconds] = until([[0.02, 4], [0.2, 2], [0.02, 20]]);
    expect(state).toBe("finished");
    expect(seconds).toBeLessThan(12);
  });

  it("measures loudness", () => {
    expect(loudness([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5);
    expect(loudness([])).toBe(0);
  });
});

describe("the part of a recording with a voice in it", () => {
  const RATE = 16000;
  /** A hum as loud as each part says ([RMS, seconds]). */
  const recording = (...parts: [level: number, seconds: number][]) =>
    Float32Array.from(parts.flatMap(([level, seconds]) => Array.from({ length: seconds * RATE }, (_, i) => level * Math.SQRT2 * Math.sin(i / 3))));
  const seconds = (samples: Float32Array | null) => (samples ? samples.length / RATE : null);

  it("a short word, without the seconds of quiet around it", () => {
    expect(seconds(spokenPart(recording([0.001, 1], [0.1, 0.3], [0.001, 3]), RATE))).toBeCloseTo(0.9, 1);
  });

  it("keeps a pause between words", () => {
    expect(seconds(spokenPart(recording([0.001, 1], [0.1, 0.5], [0.001, 2], [0.1, 0.5], [0.001, 3]), RATE))).toBeCloseTo(3.6, 1);
  });

  it("a quiet voice in a quiet room counts", () => {
    expect(seconds(spokenPart(recording([0.0005, 1], [0.006, 0.4], [0.0005, 3]), RATE))).toBeCloseTo(1, 1);
  });

  it("nobody spoke: quiet, a steady hum, or a bump", () => {
    expect(spokenPart(recording([0.001, 4]), RATE)).toBeNull();
    expect(spokenPart(recording([0.01, 4]), RATE)).toBeNull();
    expect(spokenPart(recording([0.001, 1], [0.4, 0.03], [0.001, 3]), RATE)).toBeNull();
    expect(spokenPart(new Float32Array(0), RATE)).toBeNull();
  });

  it("when in doubt it's all kept: a very noisy room, or a clip that's all voice", () => {
    expect(seconds(spokenPart(recording([0.04, 1], [0.2, 0.5], [0.04, 1]), RATE))).toBe(2.5);
    expect(seconds(spokenPart(recording([0.1, 0.5]), RATE))).toBe(0.5);
  });
});
