import { towards } from "./Movement";
import type { Vec2 } from "./types";

/**
 * Walks a list of waypoints (from `findPath`), immutably. Each frame,
 * `steer(position)` says which way to go next and returns the follower that
 * remains; once every waypoint is reached it's `done` and gives no direction.
 */
export class PathFollower {
  static readonly idle = new PathFollower([]);

  private constructor(private readonly waypoints: readonly Vec2[]) {}

  static along(waypoints: readonly Vec2[]): PathFollower {
    return waypoints.length ? new PathFollower(waypoints) : PathFollower.idle;
  }

  get done(): boolean {
    return this.waypoints.length === 0;
  }

  /** The final waypoint, if still walking. */
  get destination(): Vec2 | null {
    return this.waypoints.at(-1) ?? null;
  }

  /** Drops waypoints already reached, then returns [rest, direction to the next one (null when done)]. */
  steer(position: Vec2): [PathFollower, Vec2 | null] {
    let i = 0;
    while (i < this.waypoints.length) {
      const dir = towards(position, this.waypoints[i]);
      if (dir) return [i === 0 ? this : new PathFollower(this.waypoints.slice(i)), dir];
      i++;
    }
    return [PathFollower.idle, null];
  }
}
