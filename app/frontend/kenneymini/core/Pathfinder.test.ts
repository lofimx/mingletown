import { describe, expect, it } from "vitest";
import { gridMap } from "./fixtures";
import { clearLine, findPath } from "./Pathfinder";
import type { Vec2 } from "./types";
import { Walkability } from "./Walkability";

const walkOf = (rows: string[]) => Walkability.fromMap(gridMap(rows));

/** Every leg of the walk (from the start) is clear for the player's body. */
function walkable(walk: Walkability, from: Vec2, path: Vec2[]): boolean {
  let at = from;
  for (const p of path) {
    if (!clearLine(walk, at, p)) return false;
    at = p;
  }
  return true;
}

// A room with a door at (4,4), like Plaza's shop.
const ROOM = [
  ".........",
  ".#######.",
  ".#.....#.",
  ".#.....#.",
  ".###.###.",
  ".........",
  ".........",
];

describe("findPath", () => {
  it("walks straight when nothing is in the way", () => {
    const walk = walkOf(ROOM);
    expect(findPath(walk, { x: 0, z: 5 }, { x: 8, z: 6 })).toEqual([{ x: 8, z: 6 }]);
  });

  it("goes out through the doorway instead of into the wall", () => {
    const walk = walkOf(ROOM);
    const from = { x: 6, z: 3 };
    const to = { x: 7, z: 6 };
    expect(clearLine(walk, from, to)).toBe(false); // straight there hits the wall
    const path = findPath(walk, from, to);
    expect(path.at(-1)).toEqual(to);
    expect(walkable(walk, from, path)).toBe(true);
  });

  it("goes into a room from outside", () => {
    const walk = walkOf(ROOM);
    const from = { x: 8, z: 6 };
    const path = findPath(walk, from, { x: 2, z: 2 });
    expect(path.at(-1)).toEqual({ x: 2, z: 2 });
    expect(walkable(walk, from, path)).toBe(true);
  });

  it("smooths the path to a few waypoints instead of one per cell", () => {
    const walk = walkOf(ROOM);
    const path = findPath(walk, { x: 6, z: 2 }, { x: 8, z: 6 });
    expect(path.length).toBeLessThanOrEqual(4);
  });

  it("never cuts a wall corner diagonally", () => {
    const walk = walkOf([
      "..",
      "#.",
    ]);
    // (0,0) -> (1,1) diagonally would clip the wall at (0,1); go via (1,0).
    expect(findPath(walk, { x: 0, z: 0 }, { x: 1, z: 1 })).toEqual([{ x: 1, z: 0 }, { x: 1, z: 1 }]);
  });

  it("starts from the real (off-centre) position, not the cell centre", () => {
    const walk = walkOf(ROOM);
    const from = { x: 0.3, z: 5.2 };
    const path = findPath(walk, from, { x: 6, z: 6 });
    expect(path).toEqual([{ x: 6, z: 6 }]);
  });

  it("clicking a blocked cell walks to the nearest open cell beside it", () => {
    const walk = walkOf(ROOM);
    const path = findPath(walk, { x: 4, z: 6 }, { x: 5, z: 4 }); // the wall right of the door
    const end = path.at(-1)!;
    expect(walk.isWalkableCell(end.x, end.z)).toBe(true);
    expect(end).toEqual({ x: 5, z: 5 }); // next to it, on your side of the wall
  });

  it("clicking somewhere unreachable walks to the closest point you can reach", () => {
    const walk = walkOf([
      "...#..",
      "...#..",
      "...#..",
    ]);
    const path = findPath(walk, { x: 0, z: 1 }, { x: 5, z: 1 });
    expect(path.at(-1)).toEqual({ x: 2, z: 1 });
  });

  it("does nothing when you're already on the clicked cell, and centres you when you're off it", () => {
    const walk = walkOf(ROOM);
    expect(findPath(walk, { x: 5, z: 5 }, { x: 5.2, z: 4.9 })).toEqual([]);
    expect(findPath(walk, { x: 5.3, z: 5 }, { x: 5, z: 5 })).toEqual([{ x: 5, z: 5 }]);
  });

  it("finds paths across a bigger maze, with every leg clear for the body", () => {
    const walk = walkOf([
      "..........#.........",
      ".########.#.#######.",
      ".#......#.#.#.....#.",
      ".#.####.#...#.###.#.",
      ".#.#..#.#####.#.#.#.",
      ".#.#..#.......#.#.#.",
      ".#.####.#######.#.#.",
      ".#..............#.#.",
      ".################.#.",
      "..................#.",
    ]);
    const from = { x: 0, z: 9 };
    const path = findPath(walk, from, { x: 19, z: 9 });
    expect(path.at(-1)).toEqual({ x: 19, z: 9 });
    expect(walkable(walk, from, path)).toBe(true);
  });
});
