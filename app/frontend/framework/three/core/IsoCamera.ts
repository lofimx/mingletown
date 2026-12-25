import type { Vec2 } from "../../grid/types";

/** The orthographic camera's extents, in world units either side of its centre. */
export interface Frustum {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
const WHEEL_STEP = 1.25;

/** What a width × height viewport shows at +zoom+: +viewHeight+ world units tall at zoom 1. */
export function frustum(width: number, height: number, zoom: number, viewHeight: number): Frustum {
  const half = viewHeight / zoom / 2;
  const aspect = width > 0 && height > 0 ? width / height : 1;
  return { left: -half * aspect, right: half * aspect, top: half, bottom: -half };
}

const clamped = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** The zoom after +steps+ wheel notches (positive: closer). */
export const zoomedBy = (zoom: number, steps: number) => clamped(zoom * Math.pow(WHEEL_STEP, steps));

/** The zoom scaled by a continuous +factor+ (a pinch), within the same limits. */
export const zoomedByFactor = (zoom: number, factor: number) => clamped(zoom * factor);

/**
 * Where the camera's focus goes this frame on its way to +target+: it closes
 * rate × dt of the gap (all of it on a slow frame, or when +snap+).
 */
export function followStep(focus: Vec2, target: Vec2, dt: number, rate: number, snap: boolean): Vec2 {
  const k = snap ? 1 : Math.min(1, rate * dt);
  return { x: focus.x + (target.x - focus.x) * k, z: focus.z + (target.z - focus.z) * k };
}
