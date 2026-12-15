/** A position on the ground plane, in cell units (1 unit = 1 grid cell). */
export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export const ZERO: Vec2 = { x: 0, z: 0 };

/** A player as sent over the wire by Kenneymini::Player#as_wire. */
export interface PlayerState {
  readonly username: string;
  readonly character: string;
  readonly x: number;
  readonly z: number;
  readonly facing: number;
}

export function cellOf(pos: Vec2): string {
  return `${Math.round(pos.x)},${Math.round(pos.z)}`;
}
