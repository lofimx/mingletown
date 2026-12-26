/** Where the rails go (pure): a winding, rolling line under the ground, level and straight at both stations. */
export const LENGTH = 1080; // 6 units a second at the usual speed

export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A place on the track, and which way the train faces there: yaw about y, pitch (nose up), roll into the bends. Radians; at no yaw it heads to +z. */
export interface Frame extends Point {
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
}

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** None at the stations, all of it between. */
const wild = (d: number): number => smooth(12, 70, d) * (1 - smooth(LENGTH - 70, LENGTH - 12, d));

export function pointAt(d: number): Point {
  const w = wild(d);
  return { x: w * (15 * Math.sin(d / 47) + 7 * Math.sin(d / 21 + 1)), y: w * (6.5 * Math.sin(d / 29) + 2.2 * Math.sin(d / 12.5 + 2)), z: d };
}

const STEP = 0.5;

export function frameAt(d: number): Frame {
  const at = pointAt(d), before = pointAt(d - STEP), after = pointAt(d + STEP);
  const dx = after.x - before.x, dy = after.y - before.y, dz = after.z - before.z;
  const yaw = Math.atan2(dx, dz);
  const bend = (after.x - 2 * at.x + before.x) / (STEP * STEP);
  return { ...at, yaw, pitch: Math.atan2(dy, Math.hypot(dx, dz)), roll: Math.max(-0.5, Math.min(0.5, -bend * 8)) };
}
