const FRAME_MS = 1000 / 30; // enough for a small picture, and half the work
const LATE_MS = 50; // a page whose frames come further apart than this is struggling
const SHARE = 8; // then a picture is drawn once in this many of its frames

/**
 * How long to wait before drawing small pictures again: the world, and
 * buttons that answer, come first. +gap+ is how far apart the page's frames
 * come (what drawing costs shows there: the graphics are done later, so
 * timing the calls themselves says little); +spent+ how long the calls took.
 */
export function wait(gap: number, spent: number): number {
  return Math.max(FRAME_MS, gap > LATE_MS ? gap * SHARE : 0, spent * SHARE);
}

/** The usual gap, a little nearer to the last one. */
export const smoothed = (usual: number, gap: number): number => usual + (Math.min(gap, 1000) - usual) * 0.2;

/**
 * When to draw the world behind an open dialog: thirty times a second, or on
 * a machine that struggles seldom enough that what's in the dialog answers.
 * What drawing costs shows in the longest gap between the page's frames since
 * the last time it was drawn.
 */
export class Backdrop {
  private cost = 0;
  private longest = 0;
  private since = 0;

  /** Its picture is gone (the window changed size, which a phone's keyboard does too): it's drawn at the next frame. */
  lost(): void {
    this.since = Infinity;
  }

  /** A frame, +gap+ ms after the last; +behind+: a dialog is open over the world. Is the world drawn now? */
  draws(gap: number, behind: boolean): boolean {
    this.longest = Math.max(this.longest, gap);
    this.since += gap;
    if (behind && this.since < wait(this.cost, 0)) return false;
    this.cost = smoothed(this.cost, this.longest);
    this.longest = this.since = 0;
    return true;
  }
}
