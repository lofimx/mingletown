import { BLOCKING, type Level, type Line } from "./Level";
import type { SectorShapes } from "./SectorShapes";
import type { Specials } from "./Specials";

export const TIC = 1 / 35;
export const RADIUS = 16;
const HEIGHT = 56;
const STEP = 24;
export const VIEW_HEIGHT = 41;
const FORWARD = 25 * 2048 / 65536; // walking thrust a tic (Doom's forwardmove)
const SIDE = 24 * 2048 / 65536;
const FRICTION = 0xe800 / 0x10000;
const STOP = 0x1000 / 0x10000;
const TURN = (640 / 65536) * Math.PI * 2; // a tic of turning (Doom's angleturn)
const GRAVITY = 1;
const GRID = 128;

/** A body walking a map, in map units; angle is radians anticlockwise from east (Doom's). */
export interface Body {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly momX: number;
  readonly momY: number;
  readonly momZ: number;
  readonly angle: number;
  /** The eye's height above z: dips when stepping up, then recovers (Doom's view smoothing). */
  readonly view: number;
}

/** What the player asks for this tic: each -1, 0 or 1 (forward, right, anticlockwise). */
export interface Steer {
  readonly forward: number;
  readonly strafe: number;
  readonly turn: number;
}

/** Something solid standing on the map: furniture, other people. */
export interface Obstacle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Doom's rules for walking (pure, a tic at a time): momentum with friction,
 * sliding along walls, steps up to 24 units, room for a 56-unit body,
 * falling, and floors carrying you up and down. Doors and lifts move the
 * heights (Specials).
 */
export class Motion {
  private readonly grid = new Map<string, Line[]>();

  constructor(private readonly level: Level, private readonly shapes: SectorShapes, private readonly heights: Specials) {
    for (const line of level.lines) {
      const a = level.vertexes[line.from];
      const b = level.vertexes[line.to];
      for (let gx = Math.floor(Math.min(a.x, b.x) / GRID) - 1; gx <= Math.floor(Math.max(a.x, b.x) / GRID) + 1; gx++) {
        for (let gy = Math.floor(Math.min(a.y, b.y) / GRID) - 1; gy <= Math.floor(Math.max(a.y, b.y) / GRID) + 1; gy++) {
          const key = `${gx},${gy}`;
          (this.grid.get(key) ?? this.grid.set(key, []).get(key)!).push(line);
        }
      }
    }
  }

  /** A body standing at (x, y), facing +angle+, on the floor there. */
  standAt(x: number, y: number, angle: number): Body {
    const z = this.room(x, y)?.floor ?? 0;
    return { x, y, z, momX: 0, momY: 0, momZ: 0, angle, view: VIEW_HEIGHT };
  }

  /** One tic: turn, thrust, move (sliding along walls), then fall or rise with the floor. */
  tic(body: Body, steer: Steer, obstacles: readonly Obstacle[] = []): Body {
    const angle = body.angle + steer.turn * TURN;
    let momX = body.momX + Math.cos(angle) * FORWARD * steer.forward + Math.cos(angle - Math.PI / 2) * SIDE * steer.strafe;
    let momY = body.momY + Math.sin(angle) * FORWARD * steer.forward + Math.sin(angle - Math.PI / 2) * SIDE * steer.strafe;

    let { x, y } = body;
    const moved = this.slide(x, y, momX, momY, body.z, obstacles);
    if (moved.blockedX) momX = 0;
    if (moved.blockedY) momY = 0;
    ({ x, y } = moved);

    const pushing = steer.forward !== 0 || steer.strafe !== 0;
    momX *= FRICTION;
    momY *= FRICTION;
    if (!pushing && Math.abs(momX) < STOP && Math.abs(momY) < STOP) momX = momY = 0;

    const floor = this.room(x, y)?.floor ?? body.z;
    let z = body.z;
    let momZ = body.momZ;
    let view = body.view;
    if (floor > z) { // a step up, or a lift rising: the eye dips and recovers
      view = Math.max(VIEW_HEIGHT / 2, view - (floor - z));
      z = floor;
      momZ = 0;
    } else if (floor < z) {
      momZ -= GRAVITY;
      z = Math.max(floor, z + momZ);
      if (z === floor) momZ = 0;
    }
    if (view < VIEW_HEIGHT) view = Math.min(VIEW_HEIGHT, view + Math.max(1, (VIEW_HEIGHT - view) / 8));
    return { x, y, z, momX, momY, momZ, angle, view };
  }

  /** Every sector a body at (x, y) touches (to stop doors closing on it). */
  touching(x: number, y: number): Set<number> {
    const sectors = new Set<number>();
    const here = this.shapes.sectorAt(x, y);
    if (here >= 0) sectors.add(here);
    for (const line of this.near(x, y)) {
      const a = this.level.vertexes[line.from];
      const b = this.level.vertexes[line.to];
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) >= RADIUS) continue;
      sectors.add(this.level.frontSector(line));
      const back = this.level.backSector(line);
      if (back >= 0) sectors.add(back);
    }
    return sectors;
  }

  /**
   * The floor and ceiling a body at (x, y) would have (the highest floor and
   * lowest ceiling of what it touches), or null where it can't be: outside
   * the map, or overlapping a wall.
   */
  room(x: number, y: number): { floor: number; ceiling: number } | null {
    const here = this.shapes.sectorAt(x, y);
    if (here < 0) return null;
    let floor = this.heights.floor[here];
    let ceiling = this.heights.ceiling[here];
    for (const line of this.near(x, y)) {
      const a = this.level.vertexes[line.from];
      const b = this.level.vertexes[line.to];
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) >= RADIUS) continue;
      const back = this.level.backSector(line);
      if (back < 0 || line.flags & BLOCKING) return null;
      const front = this.level.frontSector(line);
      floor = Math.max(floor, this.heights.floor[front], this.heights.floor[back]);
      ceiling = Math.min(ceiling, this.heights.ceiling[front], this.heights.ceiling[back]);
    }
    return { floor, ceiling };
  }

  /** Whether a body standing at height +z+ may move to (x, y). */
  private fits(x: number, y: number, z: number, from: { x: number; y: number }, obstacles: readonly Obstacle[]): boolean {
    const room = this.room(x, y);
    if (!room || room.ceiling - room.floor < HEIGHT || room.floor - z > STEP || room.ceiling - z < HEIGHT) return false;
    // Overlapping something already (arriving on top of someone), you may still move away from it.
    return obstacles.every((o) => {
      const d = Math.hypot(x - o.x, y - o.y);
      return d >= o.radius + RADIUS || d > Math.hypot(from.x - o.x, from.y - o.y);
    });
  }

  /** Moves as far as Doom would: all the way, else along the wall (one axis at a time). */
  private slide(x: number, y: number, dx: number, dy: number, z: number, obstacles: readonly Obstacle[]) {
    const from = { x, y };
    if (dx === 0 && dy === 0) return { x, y, blockedX: false, blockedY: false };
    // Long moves go in steps, so nothing thin is skipped.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (RADIUS / 2)));
    let blockedX = false, blockedY = false;
    for (let i = 0; i < steps; i++) {
      const sx = blockedX ? 0 : dx / steps;
      const sy = blockedY ? 0 : dy / steps;
      if (this.fits(x + sx, y + sy, z, from, obstacles)) {
        x += sx;
        y += sy;
      } else if (sx !== 0 && this.fits(x + sx, y, z, from, obstacles)) {
        x += sx;
        blockedY = true;
      } else if (sy !== 0 && this.fits(x, y + sy, z, from, obstacles)) {
        y += sy;
        blockedX = true;
      } else {
        return { x, y, blockedX: true, blockedY: true };
      }
    }
    return { x, y, blockedX, blockedY };
  }

  private near(x: number, y: number): Line[] {
    return this.grid.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? [];
  }
}
