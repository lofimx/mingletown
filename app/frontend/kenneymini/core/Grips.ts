/**
 * How a Kenney Mini character holds each weapon (the characters pack's
 * models) in its right fist, and how it attacks with it. Pure.
 *
 * Measured from the models (plans/2026-12-19-6-mini-weapon-grips.md): the
 * character rig's arm-right bone runs along its own −x from the shoulder,
 * with the fist at HAND; in the "holding-right" pose the arm points forward,
 * so −x is forward and +y up. Weapons are modelled upright along their +y:
 * the sword with its hilt at the origin and its crossguard along x, the
 * spear from its butt (0) to its point (0.6), the bow from tip to tip
 * (0 to 0.48) with its limbs bowing out towards +z.
 */

/** The fist, in the arm-right bone's space. */
export const HAND: readonly [number, number, number] = [-0.27, 0, 0.04];

/**
 * sweep: a sword's sideways swing (Zelda, Secret of Mana: Steven,
 * 2026-12-19); punch: Kenney's melee clip, for bare hands; stab: a spear's
 * thrust; shoot: a bow's.
 */
export type Attack = "sweep" | "punch" | "stab" | "shoot";

export interface Grip {
  /** The point on the weapon (in its own space) that sits in the fist. */
  readonly at: readonly [number, number, number];
  /** Turned about its own length (+y) first, in radians. */
  readonly turn: number;
  /** Then tipped forward, towards the bone's −x (π/2: pointing straight ahead). */
  readonly tilt: number;
}

const GRIPS: Readonly<Record<string, Grip>> = {
  // Upright, the crossguard across the fist, leaning a little forward.
  sword: { at: [0, -0.05, 0], turn: -Math.PI / 2, tilt: 0.35 },
  // Held a third of the way up, pointing ahead and a little up.
  spear: { at: [0, 0.2, 0], turn: 0, tilt: Math.PI / 2 - 0.3 },
  // Upright by its middle, the string towards you and the limbs away.
  bow: { at: [-0.04, 0.24, 0.11], turn: -Math.PI / 2, tilt: 0 },
};

export function gripFor(kind: string): Grip {
  return GRIPS[kind] ?? GRIPS.sword;
}

const ATTACKS: Readonly<Record<string, Attack>> = { spear: "stab", bow: "shoot" };

/** How you attack holding +kind+ (null: bare hands). */
export function attackFor(kind: string | null): Attack {
  if (!kind) return "punch";
  return ATTACKS[kind] ?? "sweep";
}

/** Seconds a sweep takes. */
export const SWEEP_S = 0.32;
const SWEEP_FROM = -1.2; // the arm out to the right (radians about the torso's up)
const SWEEP_TO = 1.1; // across to the left
const FLATTEN = 0.15; // of the sweep, to lay the blade flat and stand it back up

/**
 * A sweep +t+ of the way through (0 to 1): how far the arm has turned about
 * the torso's up axis (+: towards the character's left), and how much the
 * blade has been laid flat (0: as held, 1: flat, pointing along the arm).
 * The arm whips across fastest in the middle.
 */
export function sweepAt(t: number): { yaw: number; flat: number } {
  const u = Math.min(1, Math.max(0, t));
  const eased = u * u * (3 - 2 * u);
  const flat = Math.min(1, u / FLATTEN, (1 - u) / FLATTEN);
  return { yaw: SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * eased, flat };
}
