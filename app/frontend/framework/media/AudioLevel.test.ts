import { describe, expect, it } from "vitest";
import { levelFromSamples } from "./AudioLevel";

describe("levelFromSamples", () => {
  it("is 0 for silence and for no samples", () => {
    expect(levelFromSamples(new Float32Array(128))).toBe(0);
    expect(levelFromSamples([])).toBe(0);
  });

  it("rises with loudness and is capped at 1", () => {
    const quiet = levelFromSamples(new Float32Array(128).fill(0.02));
    const loud = levelFromSamples(new Float32Array(128).fill(0.2));
    expect(loud).toBeGreaterThan(quiet);
    expect(levelFromSamples(new Float32Array(128).fill(1))).toBe(1);
  });
});
