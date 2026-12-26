export interface Size {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const MARGIN = 1.12;

/**
 * How far away a camera +angle+ degrees tall must be to see something +size+
 * big, whole, in a picture +aspect+ wide for its height; and the height of
 * its middle. Something that turns needs room for its corners.
 */
export function fitted(size: Size, aspect: number, angle: number, turning: boolean): { distance: number; middle: number } {
  const wide = turning ? Math.hypot(size.x, size.z) : size.x;
  const deep = turning ? wide : size.z;
  const half = Math.tan((angle * Math.PI) / 360);
  const distance = (Math.max(size.y / 2 / half, wide / 2 / (half * aspect)) * MARGIN) + deep / 2;
  return { distance, middle: size.y / 2 };
}
