import type { Vec2 } from "./types";

export interface DirectionKeys {
  readonly up: boolean;
  readonly down: boolean;
  readonly left: boolean;
  readonly right: boolean;
}

/**
 * The camera sits at (+d, +d, +d) relative to its target, so on the ground
 * "screen up" is world (-1, -1) and "screen right" is world (1, -1).
 * Returns an unnormalised world direction, or ZERO-length if no keys are held.
 */
export function keysToWorldDirection(keys: DirectionKeys): Vec2 {
  const up = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const right = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  return { x: -up + right, z: -up - right };
}
