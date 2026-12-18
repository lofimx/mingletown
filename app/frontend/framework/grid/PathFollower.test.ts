import { describe, expect, it } from "vitest";
import { PathFollower } from "./PathFollower";

describe("PathFollower", () => {
  it("heads for each waypoint in turn, then is done", () => {
    let f = PathFollower.along([{ x: 2, z: 0 }, { x: 2, z: 3 }]);
    expect(f.destination).toEqual({ x: 2, z: 3 });

    let dir;
    [f, dir] = f.steer({ x: 0, z: 0 });
    expect(dir).toEqual({ x: 2, z: 0 });

    [f, dir] = f.steer({ x: 2, z: 0 }); // reached the first: on to the second
    expect(dir).toEqual({ x: 0, z: 3 });

    [f, dir] = f.steer({ x: 2, z: 3 });
    expect(dir).toBeNull();
    expect(f.done).toBe(true);
  });

  it("an empty path is idle", () => {
    const f = PathFollower.along([]);
    expect(f.done).toBe(true);
    expect(f.steer({ x: 1, z: 1 })).toEqual([PathFollower.idle, null]);
  });

  it("is immutable", () => {
    const f = PathFollower.along([{ x: 1, z: 0 }, { x: 2, z: 0 }]);
    f.steer({ x: 1, z: 0 });
    expect(f.destination).toEqual({ x: 2, z: 0 });
    expect(f.steer({ x: 0, z: 0 })[1]).toEqual({ x: 1, z: 0 });
  });
});
