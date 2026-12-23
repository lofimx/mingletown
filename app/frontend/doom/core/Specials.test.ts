import { describe, expect, it } from "vitest";
import { Level } from "./Level";
import { DOOR_WAIT, LIFT_WAIT, Specials } from "./Specials";
import { twoRooms } from "./TestLevels";

const ticks = (s: Specials, n: number, blocked?: (sector: number) => boolean) => { for (let i = 0; i < n; i++) s.tick(blocked); };

describe("Specials: doors", () => {
  // Room 0 (x 0..256) faces a closed door sector (room 1: ceiling at its floor) across x = 256.
  const door = () => new Specials(Level.parse(twoRooms(0, 1, 0, { ceiling: 0 })));

  it("opens when you use its face from the front, up to 4 below the lowest neighbouring ceiling, waits, then closes", () => {
    const s = door();
    expect(s.use(200, 128, Math.PI)).toBe(false); // facing away
    expect(s.use(200, 128, 0)).toBe(true);
    ticks(s, 10);
    expect(s.ceiling[1]).toBe(20);
    expect(s.changed.has(1)).toBe(true);
    ticks(s, 52);
    expect(s.ceiling[1]).toBe(124);
    ticks(s, DOOR_WAIT + 62);
    expect(s.ceiling[1]).toBe(0);
    expect(s.isMoving(1)).toBe(false);
  });

  it("knows which sectors can move", () => {
    expect([...door().movable()]).toEqual([1]);
    expect([...new Specials(Level.parse(twoRooms(64, 88, 5, { tag: 5 }))).movable()]).toEqual([1]);
    expect([...new Specials(Level.parse(twoRooms())).movable()]).toEqual([]);
  });

  it("is out of reach from further than 64 units", () => {
    expect(door().use(100, 128, 0)).toBe(false);
  });

  it("opens again instead of closing on someone standing in it", () => {
    const s = door();
    s.use(200, 128, 0);
    ticks(s, 62 + DOOR_WAIT + 5);
    const closing = s.ceiling[1];
    expect(closing).toBeLessThan(124);
    ticks(s, 3, (sector) => sector === 1);
    expect(s.ceiling[1]).toBeGreaterThan(closing);
  });
});

describe("Specials: lifts", () => {
  it("lowers tagged sectors to the lowest neighbouring floor when walked over, waits, then rises", () => {
    // Room 1 is a lift (tag 5) 64 up; crossing the joint line (special 88, tag 5) sets it off.
    const s = new Specials(Level.parse(twoRooms(64, 88, 5, { tag: 5 })));
    s.walked(200, 128, 300, 128);
    ticks(s, 16);
    expect(s.floor[1]).toBe(0);
    ticks(s, LIFT_WAIT + 16);
    expect(s.floor[1]).toBe(64);
  });

  it("can't be set off through a wall", () => {
    const s = new Specials(Level.parse(twoRooms(64, 62, 5, { tag: 5 })));
    expect(s.use(200, 128, 0)).toBe(true);
    const walled = new Specials(Level.parse(twoRooms(64, 62, 5, { tag: 5 })));
    expect(walled.use(20, 128, Math.PI)).toBe(false); // the west wall is in the way, and nothing's there
  });
});
