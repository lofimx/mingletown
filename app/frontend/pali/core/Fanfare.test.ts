import { describe, expect, it } from "vitest";
import { fanfare, hertz, lasts, stepChime } from "./Fanfare";

describe("the fanfare", () => {
  it("is on an instrument of the language's music", () => {
    expect((["fr", "ja", "hi", "pi"] as const).map((l) => fanfare(l).instrument.name)).toEqual(["accordion", "koto", "bansuri", "vīṇā"]);
  });

  it.each(["fr", "ja", "hi", "pi", "sa"] as const)("in %s rises to its last note, and lasts under three seconds (WCAG 1.4.2)", (language) => {
    const tune = fanfare(language);
    const melody = tune.notes.map((n) => n.pitch);
    expect(Math.max(...melody)).toBeGreaterThan(melody[0]);
    expect(lasts(tune)).toBeLessThan(3);
  });

  it.each(["fr", "ja", "hi", "pi", "sa"] as const)("a step's chime in %s is on the same instrument, and shorter", (language) => {
    expect(stepChime(language).instrument).toBe(fanfare(language).instrument);
    expect(Math.max(...stepChime(language).notes.map((n) => n.at + n.for))).toBeLessThan(0.8);
  });

  it("knows its notes", () => {
    expect(hertz(69)).toBe(440);
    expect(hertz(81)).toBeCloseTo(880);
  });
});
