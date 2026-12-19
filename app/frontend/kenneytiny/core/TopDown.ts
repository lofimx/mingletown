import type { Vec2 } from "../../framework/grid/types";
import type { DirectionKeys } from "../../framework/input/KeyboardInput";

/** Top-down: up on screen is north (-z), right is east (+x). Unnormalised. */
export function keysToDirection(keys: DirectionKeys): Vec2 {
  return {
    x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
    z: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
  };
}
