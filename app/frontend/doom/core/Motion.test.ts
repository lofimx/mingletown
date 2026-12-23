import { describe, expect, it } from "vitest";
import { Level } from "./Level";
import { Motion, RADIUS, VIEW_HEIGHT, type Body, type Steer } from "./Motion";
import { SectorShapes } from "./SectorShapes";
import { Specials } from "./Specials";
import { twoRooms } from "./TestLevels";

function world(rise = 0, room1 = {}) {
  const level = Level.parse(twoRooms(rise, 0, 0, room1));
  const specials = new Specials(level);
  return { motion: new Motion(level, new SectorShapes(level), specials), specials };
}

const run = (motion: Motion, body: Body, steer: Steer, n: number, obstacles = []) => {
  for (let i = 0; i < n; i++) body = motion.tic(body, steer, obstacles);
  return body;
};
const EAST = 0;

describe("Motion", () => {
  it("walks at Doom's pace, and comes to a stop with friction", () => {
    const { motion } = world();
    let body = run(motion, motion.standAt(64, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 10);
    expect(body.x).toBeGreaterThan(64 + 25);
    expect(body.y).toBeCloseTo(128);
    body = run(motion, body, { forward: 0, strafe: 0, turn: 0 }, 60);
    expect(body.momX).toBe(0);
  });

  it("stops at walls, keeping its radius away, and slides along them", () => {
    const { motion } = world();
    const body = run(motion, motion.standAt(400, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 40);
    expect(body.x).toBeLessThanOrEqual(512 - RADIUS);
    expect(body.x).toBeGreaterThan(512 - RADIUS - 9);
    const diagonal = run(motion, motion.standAt(400, 128, Math.PI / 4), { forward: 1, strafe: 0, turn: 0 }, 40);
    expect(diagonal.y).toBeGreaterThan(200); // slid north along the east wall
  });

  it("steps up 24 units, with the eye dipping and recovering, but not 25", () => {
    const { motion } = world(24);
    let body = run(motion, motion.standAt(200, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 12);
    expect(body.z).toBe(24);
    expect(body.view).toBeLessThan(VIEW_HEIGHT);
    body = run(motion, body, { forward: 0, strafe: 0, turn: 0 }, 30);
    expect(body.view).toBe(VIEW_HEIGHT);

    const tall = world(25).motion;
    expect(run(tall, tall.standAt(200, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 20).x).toBeLessThan(256);
  });

  it("falls off ledges, and fits only where there's room for a body", () => {
    const { motion } = world(-64);
    const body = run(motion, motion.standAt(200, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 30);
    expect(body.z).toBe(-64);
    const low = world(0, { ceiling: 40 }).motion;
    expect(run(low, low.standAt(200, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 20).x).toBeLessThan(256);
  });

  it("is carried up by a rising floor", () => {
    const { motion, specials } = world();
    let body = motion.standAt(300, 128, EAST);
    specials.floor[1] = 16;
    body = motion.tic(body, { forward: 0, strafe: 0, turn: 0 });
    expect(body.z).toBe(16);
  });

  it("is stopped by obstacles, but may move away from one it overlaps", () => {
    const { motion } = world();
    const desk = [{ x: 150, y: 128, radius: 20 }];
    const body = run(motion, motion.standAt(64, 128, EAST), { forward: 1, strafe: 0, turn: 0 }, 30, desk as never);
    expect(body.x).toBeLessThanOrEqual(150 - 20 - RADIUS);
    const away = run(motion, motion.standAt(150, 128, Math.PI), { forward: 1, strafe: 0, turn: 0 }, 5, desk as never);
    expect(away.x).toBeLessThan(150);
  });

  it("turns, and knows what sectors it touches", () => {
    const { motion } = world();
    expect(run(motion, motion.standAt(64, 128, 0), { forward: 0, strafe: 0, turn: 1 }, 35).angle).toBeCloseTo(Math.PI * 2 * 640 * 35 / 65536);
    expect([...motion.touching(250, 128)].sort()).toEqual([0, 1]);
    expect([...motion.touching(100, 128)]).toEqual([0]);
  });
});
