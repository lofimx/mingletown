/**
 * A ride inside the witch's castle, down a zipline or the slide (pure):
 * where you are along it, and what stands beside it. It lasts a few
 * seconds and can't be hurried: that's the fun of it.
 */
export type GlideKind = "zip" | "slide";
export const isGlide = (kind: unknown): kind is GlideKind => kind === "zip" || kind === "slide";

export const GLIDE_SECONDS = 4.6;
export const CALM_SECONDS = 1.6; // under reduced motion: only words

export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const ZIP_LENGTH = 34;
export const SLIDE = { radius: 3.4, turns: 2.25, drop: 11 } as const;

/** Slow to start, then steady. */
const eased = (t: number): number => (t < 0.25 ? 2 * t * t : t - 0.125) / 0.875;

/** Where you are +t+ (0 to 1) of the way; a little before 0 or after 1 is fine (the camera looks ahead). */
export function glideAt(kind: GlideKind, t: number): Spot {
  const k = t < 0 ? t * 0.2 : t > 1 ? 1 + (t - 1) : eased(t);
  if (kind === "zip") return { x: 0, y: 2.6 - 1.4 * k - Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * 0.5, z: -ZIP_LENGTH * k };
  const angle = k * SLIDE.turns * 2 * Math.PI;
  return { x: Math.cos(angle) * SLIDE.radius, y: SLIDE.drop * (1 - k), z: Math.sin(angle) * SLIDE.radius };
}

export interface Prop extends Spot {
  readonly model: string;
  readonly turn: number;
}

const BESIDE = 12; // things that go by

/** The things of the room you leave (+from+), then of the one you're going to (+to+), beside the way. */
export function propsBeside(kind: GlideKind, from: readonly string[], to: readonly string[]): Prop[] {
  return Array.from({ length: BESIDE }, (_, i) => {
    const things = i < BESIDE / 2 ? from : to;
    if (things.length === 0) return null;
    const model = things[(i % (BESIDE / 2)) % things.length], k = (i + 0.8) / BESIDE, side = i % 2 === 0 ? -1 : 1;
    if (kind === "zip") return { model, x: side * 1.9, y: 0, z: -ZIP_LENGTH * k, turn: -side * (Math.PI / 2) };
    const angle = k * SLIDE.turns * 2 * Math.PI, out = SLIDE.radius + 2.3;
    return { model, x: Math.cos(angle) * out, y: SLIDE.drop * (1 - k) - 0.6, z: Math.sin(angle) * out, turn: -angle - Math.PI / 2 };
  }).filter((p) => p !== null);
}

const PLAIN = /^(ground\/|castle-wall|castle-door|hollow-wall|fireman-pole|cushion|doormat|zipline|slide|block$|npc$|monster$|high-table|springboard|spiral)/;

/** A room's things worth seeing go by, from its map's models: each once. */
export function sights(models: readonly string[]): string[] {
  return [...new Set(models)].filter((m) => !PLAIN.test(m)).slice(0, BESIDE / 2);
}
