// What Pali's modern buildings are made of (pure): windows, walls and roofs,
// and halls you walk into. Doors towards +z.
import { block, gable, hipRoof, move, turnY, type Building, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";

/** A window: a pale frame round dark glass, on a wall facing +z at (x, y, z). */
export function window(x: number, y: number, z: number, w = 0.22, h = 0.22, frame: Colour = "pale-blue"): Part[] {
  return [block(w + 0.05, h + 0.05, 0.03, frame, x, y - 0.025, z, 0.008), block(w, h, 0.035, "glass", x, y, z + 0.004, 0.006)];
}

/** A window on a side wall (facing ±x). */
export function sideWindow(x: number, y: number, z: number, w = 0.22, h = 0.22, frame: Colour = "pale-blue"): Part[] {
  return window(0, y, 0, w, h, frame).map((p) => move(turnY(p, Math.sign(x) * Math.PI / 2), x, 0, z));
}

/** A building of w × d centred on (ox, oz), walls h tall, with a band under the eaves and a gable roof (ridge along x), or a hipped one. */
export function building(w: number, d: number, h: number, ox: number, oz: number, wall: Colour, roof: Colour, { band = "pale-blue" as Colour, rise = Math.min(0.55, d * 0.35), hipped = false } = {}): Part[] {
  return [
    block(w + 0.08, 0.1, d + 0.08, "concrete", ox, 0, oz, 0.02),
    block(w, h, d, wall, ox, 0.1, oz, 0.03),
    block(w + 0.04, 0.06, d + 0.04, band, ox, 0.1 + h - 0.06, oz, 0.015),
    move((hipped ? hipRoof : gable)(w + 0.3, d + 0.3, rise, roof), ox, 0.1 + h, oz),
  ];
}

/** Four strips t wide and h high round the lines x = ±X and z = ±Z, from height y: a footing, a band. */
export function ring(X: number, Z: number, t: number, h: number, y: number, colour: Colour): Part[] {
  return [
    block(2 * X + t, h, t, colour, 0, y, -Z, 0.01), block(2 * X + t, h, t, colour, 0, y, Z, 0.01),
    block(t, h, 2 * Z - t, colour, -X, y, 0, 0.01), block(t, h, 2 * Z - t, colour, X, y, 0, 0.01),
  ];
}

/** How a walk-in hall looks: its colours, and its size as half its cells less half (3 × 2: [7, 5]; 2 × 2: [5, 5]). */
export interface HallLook {
  readonly wall: Colour;
  readonly band: Colour;
  readonly roof: Colour;
  readonly frame?: Colour;
  readonly size?: readonly [number, number];
  /** How the roof rises, and its shape: gabled unless hipped. */
  readonly rise?: number;
  readonly hipped?: boolean;
  /** Vertical boards of this colour on the front and sides. */
  readonly boards?: Colour;
  /** Things on the roof, which go with it (snow). */
  readonly over?: readonly Part[];
}

/**
 * A building walked into (catalogue hall), its size round its anchor: walls
 * along the middle of its edge cells (which block), a door in the middle of
 * the front (+z), windows, a coloured band under the eaves and a footing.
 * Its floor is the map's ground, and what's in it are objects of their own.
 * The roof is a node of its own, hidden while you're inside.
 */
export function walkIn({ wall, band, roof, frame = "pale-blue", size: [X, Z] = [3, 2], rise = 0.9, hipped = false, boards, over = [] }: HallLook): Building {
  const h = 0.68, t = 0.14, door = 0.6, y = 0.1;
  const front = X - door / 2;
  const across = X === 3 ? [-2.2, -1.2, 1.2, 2.2] : [-1.2, 1.2];
  const windows = across.flatMap((x) => [...window(x, y + 0.24, Z + t / 2, 0.22, 0.34, frame), ...window(x, y + 0.24, -Z - t / 2 - 0.035, 0.22, 0.34, frame)]);
  const planks = boards ? [...boarding(-X, -door / 2, Z + t / 2, y, h, boards), ...boarding(door / 2, X, Z + t / 2, y, h, boards)] : [];
  return {
    body: [
      ...ring(X, Z, 0.3, y, 0, "concrete"),
      block(2 * X + t, h, t, wall, 0, y, -Z, 0.02),
      block(t, h, 2 * Z, wall, -X, y, 0, 0.02), block(t, h, 2 * Z, wall, X, y, 0, 0.02),
      block(front, h, t, wall, -(door / 2 + front / 2), y, Z, 0.02), block(front, h, t, wall, door / 2 + front / 2, y, Z, 0.02),
      block(door, 0.1, t + 0.02, wall, 0, y + h - 0.1, Z, 0.01), // over the door
      ...ring(X, Z, t + 0.04, 0.06, y + h - 0.06, band), // a band under the eaves
      block(0.9, 0.06, 0.3, "concrete", 0, 0, Z + 0.3, 0.015), // the step
      ...planks,
      ...windows,
      ...[-1, 1].flatMap((z) => [...sideWindow(X + t / 2, y + 0.24, z, 0.22, 0.34, frame), ...sideWindow(-X - t / 2, y + 0.24, z, 0.22, 0.34, frame)]),
    ],
    roof: [move((hipped ? hipRoof : gable)(2 * X + 0.5, 2 * Z + 0.5, rise, roof), 0, y + h, 0), ...over],
  };
}

/** The grooves between vertical boards, from x0 to x1 on a wall facing +z at z. */
export function boarding(x0: number, x1: number, z: number, y: number, h: number, colour: Colour, every = 0.16): Part[] {
  const n = Math.floor((x1 - x0) / every);
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => block(0.012, h - 0.08, 0.012, colour, x0 + (i + 1) * ((x1 - x0) / n), y, z, 0));
}
