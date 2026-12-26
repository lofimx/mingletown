import type { Vec2 } from "../../framework/grid/types";

/** A great dragon's fire (Pali::Monster's breath): every so many seconds, warn seconds' notice, radius cells wide, within range. */
export interface BreathSpec {
  readonly every: number;
  readonly warn: number;
  readonly radius: number;
  readonly range: number;
}

export function parseBreath(json: unknown): BreathSpec | null {
  const b = (json ?? {}) as Record<string, unknown>;
  const [every, warn, radius, range] = [b.every, b.warn, b.radius, b.range].map(Number);
  return every > 0 && warn > 0 && radius > 0 && range > 0 ? { every, warn, radius, range } : null;
}

export interface Breathed {
  readonly breath: Breath;
  /** The ground has just begun to glow. */
  readonly marked: boolean;
  /** The fire has just landed (on you, or beside you). */
  readonly landed: "hit" | "missed" | null;
}

/**
 * Fire that lands where you stood when the ground began to glow: move out
 * of the circle and it misses. Immutable, seconds in, like core/Monsters.
 */
export class Breath {
  private constructor(
    readonly spec: BreathSpec,
    /** The middle of the glowing circle, or null between breaths. */
    readonly mark: Vec2 | null,
    private readonly left: number,
  ) {}

  static of(spec: BreathSpec): Breath {
    return new Breath(spec, null, spec.every / 2);
  }

  /** How near the fire is to landing, 0 to 1. */
  get heat(): number {
    return this.mark ? 1 - this.left / this.spec.warn : 0;
  }

  /** +dt+ seconds on: the dragon at +from+ and awake (+angry+), you at +you+. */
  step(from: Vec2, you: Vec2, dt: number, angry: boolean): Breathed {
    const { spec } = this;
    const left = this.left - dt;
    if (this.mark) {
      if (left > 0) return quiet(new Breath(spec, this.mark, left));
      return { breath: new Breath(spec, null, spec.every), marked: false, landed: apart(this.mark, you) <= spec.radius ? "hit" : "missed" };
    }
    if (!angry || apart(from, you) > spec.range) return quiet(new Breath(spec, null, Math.max(left, spec.every / 2)));
    if (left > 0) return quiet(new Breath(spec, null, left));
    return { breath: new Breath(spec, { x: you.x, z: you.z }, spec.warn), marked: true, landed: null };
  }
}

const quiet = (breath: Breath): Breathed => ({ breath, marked: false, landed: null });
const apart = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
