import type { Vec2 } from "../../framework/grid/types";

/**
 * A ladder on a rail along some shelves, and whoever's on it: left and
 * right slide it a cell, up and down climb it. Immutable.
 */
export class Ladder {
  private constructor(private readonly rail: readonly [number, number], readonly x: number, private readonly z: number, readonly up: boolean) {}

  static on(rail: readonly [number, number], z: number, x = rail[0]): Ladder {
    return new Ladder(rail, Math.min(rail[1], Math.max(rail[0], x)), z, false);
  }

  slid(by: number): Ladder {
    const x = Math.min(this.rail[1], Math.max(this.rail[0], this.x + by));
    return x === this.x ? this : new Ladder(this.rail, x, this.z, this.up);
  }

  climbed(up: boolean): Ladder {
    return up === this.up ? this : new Ladder(this.rail, this.x, this.z, up);
  }

  get at(): Vec2 {
    return { x: this.x, z: this.z };
  }

  /** Where you stand once off it. */
  get foot(): Vec2 {
    return { x: this.x, z: this.z + 1 };
  }
}
