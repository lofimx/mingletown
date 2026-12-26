import { describe, expect, it } from "vitest";
import { smoothed, wait } from "./Pace";

describe("the pace of small pictures", () => {
  it("is thirty a second while the page keeps up", () => {
    expect(wait(16, 2)).toBeCloseTo(33.3, 1);
    expect(wait(33, 1)).toBeCloseTo(33.3, 1);
  });

  it("gives way when the page's frames come late, or drawing takes long", () => {
    expect(wait(100, 1)).toBe(800);
    expect(wait(16, 20)).toBe(160);
  });

  it("isn't thrown by one late frame", () => {
    expect(wait(smoothed(16, 100), 1)).toBeCloseTo(33.3, 1);
    expect([1, 2, 3, 4, 5, 6].reduce((usual) => smoothed(usual, 100), 16)).toBeGreaterThan(50);
    expect(smoothed(16, 60_000)).toBeLessThan(250); // the tab was hidden
  });
});
