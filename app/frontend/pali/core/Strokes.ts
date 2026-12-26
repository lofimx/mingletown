/** A line drawn on the paper: points from 0 to 1 across and down, so it's the same at any size. */
export interface Stroke {
  readonly colour: string;
  /** As a share of the paper's width. */
  readonly width: number;
  readonly points: readonly (readonly [number, number])[];
}

/** What has been drawn, oldest first. Immutable. */
export class Strokes {
  private constructor(readonly all: readonly Stroke[]) {}

  static readonly none = new Strokes([]);

  get empty(): boolean {
    return this.all.length === 0;
  }

  begin(colour: string, width: number, x: number, y: number): Strokes {
    return new Strokes([...this.all, { colour, width, points: [[clamp(x), clamp(y)]] }]);
  }

  /** The latest line goes on to +x+, +y+ (not for less than a hair). */
  to(x: number, y: number): Strokes {
    const last = this.all[this.all.length - 1];
    if (!last) return this;
    const point = [clamp(x), clamp(y)] as const;
    const [px, py] = last.points[last.points.length - 1];
    if (Math.hypot(point[0] - px, point[1] - py) < 0.002) return this;
    return new Strokes([...this.all.slice(0, -1), { ...last, points: [...last.points, point] }]);
  }

  undo(): Strokes {
    return new Strokes(this.all.slice(0, -1));
  }
}

const clamp = (n: number): number => Math.min(1, Math.max(0, n));
