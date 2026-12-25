// Animation clips authored as keyframes (pure): the gestures Pali's replies
// need that Kenney's rig lacks (point, bow with palms together, give with
// both hands, beckon), and the animals' idle, walk and graze.
//
// Kenney's rig: arm-left hangs at +x, arm-right at -x, the face looks along
// +z, and at rest (the identity) the arms stick straight out; Kenney's idle
// lowers them about 45°.

export interface Track {
  readonly node: string;
  readonly path: "rotation" | "translation";
  readonly times: readonly number[];
  /** 4 per key (x, y, z, w) for rotations, 3 for translations. */
  readonly values: readonly number[];
}

export interface Clip {
  readonly name: string;
  readonly tracks: readonly Track[];
}

export type Euler = readonly [number, number, number];

/** The quaternion of intrinsic rotations in XYZ order (three.js's default Euler order). */
export function quat([x, y, z]: Euler): [number, number, number, number] {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}

/** A rotation track from [time, euler] keys. Each quaternion takes the sign nearest the last, so it never spins the long way round. */
export function turn(node: string, keys: readonly (readonly [number, Euler])[]): Track {
  const values: number[] = [];
  let last: number[] | null = null;
  for (const [, e] of keys) {
    let q = quat(e);
    if (last && q[0] * last[0] + q[1] * last[1] + q[2] * last[2] + q[3] * last[3] < 0) q = q.map((v) => -v) as typeof q;
    values.push(...q);
    last = q;
  }
  return { node, path: "rotation", times: keys.map(([t]) => t), values };
}

export function shift(node: string, keys: readonly (readonly [number, readonly [number, number, number]])[]): Track {
  return { node, path: "translation", times: keys.map(([t]) => t), values: keys.flatMap(([, v]) => [...v]) };
}

/** Keys at even steps through one loop of length duration, from a function of the loop's phase (0..1); the last key repeats the first. */
export function cycle<T>(duration: number, steps: number, at: (phase: number) => T): [number, T][] {
  return Array.from({ length: steps + 1 }, (_, i) => [(i / steps) * duration, at((i % steps) / steps)]);
}

// Characters.

const ARM_DOWN = 0.78; // Kenney's idle: arms lowered about 45°
const LEFT_DOWN: Euler = [0, 0, -ARM_DOWN];
const RIGHT_DOWN: Euler = [0, 0, ARM_DOWN];
const STILL: Euler = [0, 0, 0];

/** A gesture: from rest, into a pose by `rise`, held until `hold`, back to rest at `end`. */
function gesture(name: string, rise: number, hold: number, end: number, pose: Readonly<Record<string, Euler>>, extra: readonly Track[] = []): Clip {
  const rest: Readonly<Record<string, Euler>> = { "arm-left": LEFT_DOWN, "arm-right": RIGHT_DOWN, torso: STILL, head: STILL };
  const tracks = Object.entries(pose).map(([node, p]) => turn(node, [[0, rest[node] ?? STILL], [rise, p], [hold, p], [end, rest[node] ?? STILL]]));
  return { name, tracks: [...tracks, ...extra] };
}

/** The right arm points ahead, the head and body turned a little with it. */
export const point = gesture("point", 0.3, 1.1, 1.4, {
  "arm-right": [0, Math.PI / 2, -0.25],
  torso: [0, -0.15, 0],
  head: [0.05, -0.1, 0],
});

/** Añjali: palms together before the chest, and a bow from the waist. */
export const bow = gesture("bow", 0.45, 1.25, 1.7, {
  "arm-right": [0, Math.PI / 2 + 0.55, 0.7],
  "arm-left": [0, -(Math.PI / 2 + 0.55), -0.7],
  torso: [0.42, 0, 0],
  head: [0.2, 0, 0],
});

/** Both hands held out together, offering something. */
export const give = gesture("give", 0.35, 1.0, 1.4, {
  "arm-right": [0, Math.PI / 2 + 0.25, 0.3],
  "arm-left": [0, -(Math.PI / 2 + 0.25), -0.3],
  torso: [0.15, 0, 0],
  head: [0.1, 0, 0],
});

/** "Come here": the right arm held out, the hand drawn back towards the body three times. */
export const beckon: Clip = {
  name: "beckon",
  tracks: [
    turn("arm-right", [
      [0, RIGHT_DOWN], [0.3, [0, Math.PI / 2, -0.35]],
      [0.5, [0, Math.PI / 2 + 0.35, -1.0]], [0.7, [0, Math.PI / 2, -0.35]],
      [0.9, [0, Math.PI / 2 + 0.35, -1.0]], [1.1, [0, Math.PI / 2, -0.35]],
      [1.3, [0, Math.PI / 2 + 0.35, -1.0]], [1.5, [0, Math.PI / 2, -0.35]],
      [1.8, RIGHT_DOWN],
    ]),
    turn("head", [[0, STILL], [0.3, [0, -0.15, 0.05]], [1.5, [0, -0.15, 0.05]], [1.8, STILL]]),
  ],
};

export const GESTURES: readonly Clip[] = [point, bow, give, beckon];

// Animals: a body with a head, four legs (or two for a bird) and a tail, each a node.

export interface AnimalShape {
  /** Leg node names, front-left first, in diagonal pairs: [fl, fr, bl, br]. */
  readonly legs: readonly string[];
  readonly body: string;
  readonly head: string;
  readonly tail?: string;
  /** The body's resting height. */
  readonly bodyY: number;
  readonly stride: number;
  readonly pace: number;
}

export function animalClips(a: AnimalShape): Clip[] {
  const idle: Clip = {
    name: "idle",
    tracks: [
      turn(a.head, cycle(3, 12, (p) => [Math.sin(p * Math.PI * 2) * 0.05, Math.sin(p * Math.PI * 4) * 0.12, 0] as Euler)),
      shift(a.body, cycle(3, 12, (p) => [0, a.bodyY + Math.sin(p * Math.PI * 2) * 0.004, 0] as [number, number, number])),
      ...(a.tail ? [turn(a.tail, cycle(1.5, 8, (p) => [0, Math.sin(p * Math.PI * 2) * 0.35, 0] as Euler))] : []),
    ],
  };
  const swing = (offset: number) => (p: number) => [Math.sin((p + offset) * Math.PI * 2) * a.stride, 0, 0] as Euler;
  const walk: Clip = {
    name: "walk",
    tracks: [
      ...a.legs.map((leg, i) => turn(leg, cycle(a.pace, 8, swing(i === 0 || i === 3 ? 0 : 0.5)))),
      shift(a.body, cycle(a.pace, 8, (p) => [0, a.bodyY + Math.abs(Math.sin(p * Math.PI * 2)) * 0.012, 0] as [number, number, number])),
      turn(a.head, cycle(a.pace, 8, (p) => [Math.sin(p * Math.PI * 4) * 0.06, 0, 0] as Euler)),
      ...(a.tail ? [turn(a.tail, cycle(a.pace, 8, (p) => [0, Math.sin(p * Math.PI * 2) * 0.25, 0] as Euler))] : []),
    ],
  };
  const graze: Clip = {
    name: "graze",
    tracks: [
      turn(a.head, [[0, STILL], [0.5, [0.9, 0, 0]], [0.8, [0.8, 0.1, 0]], [1.1, [0.9, -0.1, 0]], [1.4, [0.8, 0, 0]], [1.9, [0.9, 0.05, 0]], [2.4, STILL]]),
    ],
  };
  return [idle, walk, graze];
}

/** What a creature moves to gesture: its head and body, and what serves as its arms (a bunny's; a unicorn's front legs). */
export interface CreatureShape {
  readonly head: string;
  readonly body: string;
  readonly left: string;
  readonly right: string;
  /** Four-legged: only one front leg is raised, and not far. */
  readonly fours?: boolean;
}

/** The gestures of the dream realm's creatures, by the names Kenney's people have: they answer with the same stage directions. */
export function creatureGestures({ head, body, left, right, fours = false }: CreatureShape): Clip[] {
  const up = fours ? -0.7 : -1.5;
  const pose = (name: string, rise: number, hold: number, end: number, poses: Readonly<Record<string, Euler>>): Clip =>
    ({ name, tracks: Object.entries(poses).map(([node, p]) => turn(node, [[0, STILL], [rise, p], [hold, p], [end, STILL]])) });
  const waves = (axis: 0 | 1, size: number): Track => turn(head, [0, 0.15, 0.4, 0.65, 0.9, 1.1].map((t, i, all) => {
    const e: [number, number, number] = [0, 0, 0];
    e[axis] = i === 0 || i === all.length - 1 ? 0 : i % 2 ? size : -size * 0.6;
    return [t, e] as const;
  }));
  return [
    pose("point", 0.3, 1.1, 1.4, { [right]: [up, 0, 0], [head]: [0.05, -0.15, 0] }),
    pose("bow", 0.45, 1.2, 1.6, fours ? { [head]: [0.8, 0, 0], [left]: [-0.6, 0, 0] } : { [body]: [0.4, 0, 0], [head]: [0.3, 0, 0] }),
    pose("give", 0.35, 1.0, 1.4, fours ? { [head]: [0.45, 0, 0] } : { [left]: [-1.3, 0, 0], [right]: [-1.3, 0, 0], [head]: [0.12, 0, 0] }),
    { name: "beckon", tracks: [turn(right, [0, 0.3, 0.55, 0.8, 1.05, 1.3, 1.6].map((t, i, all) => [t, [i === 0 || i === all.length - 1 ? 0 : i % 2 ? up : up * 1.5, 0, 0]] as const)), waves(1, 0.12)] },
    { name: "emote-yes", tracks: [waves(0, 0.3)] },
    { name: "emote-no", tracks: [waves(1, 0.45)] },
  ];
}

/** Two-legged creatures: standing (a bob, a look round, ears or a hat swaying with the head) and walking in little hops. */
export function hopClips(a: { body: string; head: string; legs: readonly string[]; arms: readonly string[]; bodyY: number; pace: number; hop: number }): Clip[] {
  const lift = (duration: number, by: (p: number) => number) => shift(a.body, cycle(duration, 8, (p) => [0, a.bodyY + by(p), 0] as [number, number, number]));
  return [
    { name: "idle", tracks: [
      turn(a.head, cycle(3.2, 16, (p) => [Math.sin(p * Math.PI * 4) * 0.04, Math.sin(p * Math.PI * 2) * 0.18, Math.sin(p * Math.PI * 2) * 0.05] as Euler)),
      lift(1.6, (p) => Math.sin(p * Math.PI * 2) * 0.006),
    ] },
    { name: "walk", tracks: [
      lift(a.pace, (p) => Math.abs(Math.sin(p * Math.PI)) * a.hop),
      ...a.legs.map((leg, i) => turn(leg, cycle(a.pace, 8, (p) => [Math.sin((p + i * 0.5) * Math.PI * 2) * 0.55, 0, 0] as Euler))),
      ...a.arms.map((arm, i) => turn(arm, cycle(a.pace, 8, (p) => [Math.sin((p + 0.5 + i * 0.5) * Math.PI * 2) * 0.5, 0, 0] as Euler))),
    ] },
  ];
}

/** A blow: the body draws back, then lunges (monsters without Kenney's rig). */
export const lunge = (body: string): Clip => ({ name: "attack-melee-right", tracks: [turn(body, [[0, STILL], [0.7, [-0.45, 0, 0]], [0.9, [0.6, 0, 0]], [1.2, STILL]])] });

/** A bird's clips: idle (looking round, a peck), and a two-footed hop for walking. */
export function birdClips(a: { body: string; head: string; legs: readonly string[]; bodyY: number }): Clip[] {
  return [
    {
      name: "idle",
      tracks: [turn(a.head, [[0, STILL], [0.4, [0, 0.6, 0]], [0.9, [0, -0.5, 0]], [1.3, STILL], [1.5, [0.9, 0, 0]], [1.7, STILL], [2.4, STILL]])],
    },
    {
      name: "walk",
      tracks: [
        shift(a.body, cycle(0.4, 8, (p) => [0, a.bodyY + Math.abs(Math.sin(p * Math.PI)) * 0.06, 0] as [number, number, number])),
        ...a.legs.map((leg) => turn(leg, cycle(0.4, 8, (p) => [Math.sin(p * Math.PI * 2) * 0.3, 0, 0] as Euler))),
      ],
    },
    { name: "graze", tracks: [turn(a.head, [[0, STILL], [0.2, [1.0, 0, 0]], [0.35, [0.3, 0, 0]], [0.5, [1.0, 0, 0]], [0.8, STILL]])] },
  ];
}
