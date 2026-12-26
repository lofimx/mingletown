import { describe, expect, it } from "vitest";
import { Backdrop, smoothed, wait } from "./Pace";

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

describe("the world behind a dialog", () => {
  /** How many of +frames+ draw the world, when one that does makes the next come +slow+ ms later, and one that doesn't 16. */
  const drawn = (pace: Backdrop, frames: number, slow: number, behind: boolean) => {
    let count = 0, gap = 16;
    for (let i = 0; i < frames; i++) {
      const draws = pace.draws(gap, behind);
      if (draws) count++;
      gap = draws ? slow : 16;
    }
    return count;
  };

  it("is drawn at every frame with nothing over it, however slow", () => {
    expect(drawn(new Backdrop(), 100, 300, false)).toBe(100);
  });

  it("is drawn thirty times a second behind one, while the page keeps up", () => {
    expect(drawn(new Backdrop(), 120, 16, true)).toBeCloseTo(40, -1);
  });

  it("gives way behind one on a slow machine, and keeps giving way", () => {
    const pace = new Backdrop();
    drawn(pace, 20, 300, false); // walking about
    expect(drawn(pace, 1000, 300, true)).toBeLessThan(20);
    expect(drawn(pace, 1000, 300, true)).toBeGreaterThan(2); // but isn't forgotten
  });

  it("is drawn at once when its picture is lost", () => {
    const pace = new Backdrop();
    drawn(pace, 20, 300, false);
    expect(pace.draws(16, true)).toBe(false);
    pace.lost();
    expect(pace.draws(16, true)).toBe(true);
    expect(pace.draws(16, true)).toBe(false);
  });

  it("is drawn again at once when the dialog closes", () => {
    const pace = new Backdrop();
    drawn(pace, 20, 300, false);
    drawn(pace, 50, 300, true);
    expect(pace.draws(16, false)).toBe(true);
  });
});
