import { describe, expect, it } from "vitest";
import { frameAt, LENGTH, pointAt } from "./Track";

const all = Array.from({ length: LENGTH + 1 }, (_, d) => d);

describe("Track", () => {
  it("is level and straight at both stations", () => {
    for (const d of [0, 5, 10, LENGTH - 10, LENGTH]) {
      const { x, y, yaw, pitch, roll } = frameAt(d);
      for (const v of [x, y, yaw, pitch, roll]) expect(Math.abs(v)).toBeLessThan(1e-6);
    }
  });

  it("climbs, falls and bends between them, never too steeply nor with a jolt", () => {
    const frames = all.map(frameAt);
    expect(Math.max(...frames.map((f) => f.y))).toBeGreaterThan(5);
    expect(Math.max(...frames.map((f) => Math.abs(f.pitch)))).toBeLessThan(0.6);
    expect(Math.max(...frames.map((f) => Math.abs(f.yaw)))).toBeLessThan(0.8);
    for (let i = 1; i < frames.length; i++) for (const key of ["yaw", "pitch", "roll"] as const) expect(Math.abs(frames[i][key] - frames[i - 1][key])).toBeLessThan(0.09);
  });

  it("leans into its bends", () => {
    const left = all.map(frameAt).find((f, i) => i > 100 && pointAt(i + 5).x - 2 * f.x + pointAt(i - 5).x > 0.4)!;
    expect(left.roll).toBeLessThan(0);
  });
});
