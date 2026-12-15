import type { Vec2 } from "./types";

export interface Report {
  readonly x: number;
  readonly z: number;
  readonly facing: number;
}

/**
 * Decides when to tell the server about our position: at most every
 * intervalMs while moving, plus once when we come to rest. Immutable.
 */
export class MoveReporter {
  private constructor(
    private readonly last: Report | null,
    private readonly lastAt: number,
    private readonly intervalMs: number,
  ) {}

  static start(intervalMs = 100): MoveReporter {
    return new MoveReporter(null, -Infinity, intervalMs);
  }

  /** Returns the next reporter and the report to send (or null). */
  observe(pos: Vec2, facing: number, nowMs: number): [MoveReporter, Report | null] {
    const report: Report = { x: round(pos.x), z: round(pos.z), facing: round(facing) };
    if (this.last && same(this.last, report)) return [this, null];
    if (nowMs - this.lastAt < this.intervalMs) return [this, null];
    return [new MoveReporter(report, nowMs, this.intervalMs), report];
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function same(a: Report, b: Report): boolean {
  return a.x === b.x && a.z === b.z && a.facing === b.facing;
}
