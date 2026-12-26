import { describe, expect, it } from "vitest";
import { loudness, Silence } from "./Silence";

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
