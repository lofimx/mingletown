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
