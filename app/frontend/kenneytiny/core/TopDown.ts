import { facingFor } from "../../framework/grid/Movement";
import type { Vec2 } from "../../framework/grid/types";
import type { DirectionKeys } from "../../framework/input/KeyboardInput";

/** Top-down: up on screen is north (-z), right is east (+x). Unnormalised. */
export function keysToDirection(keys: DirectionKeys): Vec2 {
  return {
    x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
    z: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
  };
}

/**
 * The facing (radians, as sent over the wire) after moving along dir. Tiny
 * characters are drawn facing us, flipped for left and right, so moving
 * straight up or down keeps whichever way you last faced.
 */
export function facingAfter(dir: Vec2, previous: number): number {
  return dir.x === 0 ? previous : facingFor(dir);
}

/** Whether to draw a character mirrored (facing left). */
export function facesLeft(facing: number): boolean {
  return Math.sin(facing) < -1e-9;
}
