/** A position on a world's grid, in cell units (1 unit = 1 cell); z is the row ("south" in 2D). */
export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export const ZERO: Vec2 = { x: 0, z: 0 };

/** A player as sent over the wire by a world's Player#as_wire (Framework::PlayerRecord). */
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
