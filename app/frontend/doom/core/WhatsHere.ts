import type { Vec2 } from "../../framework/grid/types";

export interface Around {
  readonly name: string;
  readonly at: Vec2;
}

export interface Described extends Around {
  /** "Robin, 3 steps ahead and to the left". */
  readonly words: string;
  readonly steps: number;
}

const DIRECTIONS = ["ahead", "ahead and to the right", "to your right", "behind you, to the right", "behind you",
  "behind you, to the left", "to your left", "ahead and to the left"];

/** The facing (as the framework counts it: along (sin f, cos f)) from +from+ towards +to+. */
export function facingTowards(from: Vec2, to: Vec2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/**
 * What's around you, nearest first, in words (pure): each thing's distance
 * in steps (cells) and which way it is from where you face, in eighths.
 */
export function whatsHere(self: Vec2, facing: number, things: readonly Around[]): Described[] {
  return things.map((thing) => {
    const steps = Math.round(Math.hypot(thing.at.x - self.x, thing.at.z - self.z));
    if (steps === 0) return { ...thing, steps, words: `${thing.name}, right here` };
    // Turning right from your facing: in the framework's cells (x east, z south) a right turn lowers the facing.
    const turn = ((facing - facingTowards(self, thing.at)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const direction = DIRECTIONS[Math.round(turn / (Math.PI / 4)) % 8];
    return { ...thing, steps, words: `${thing.name}, ${steps === 1 ? "1 step" : `${steps} steps`} ${direction}` };
  }).sort((a, b) => a.steps - b.steps);
}
