// The magical creatures of Insomnia (pure), as rigs of rigid parts like the
// animals (animals.ts): bunnies and a mouse who walk upright, unicorns, a
// pegasus, dragons, mushroom people, and two of its monsters. Each faces +z,
// feet on y = 0, and gestures with the clips Kenney's people have
// (clips.ts), so NPC replies move them alike.
import { quadruped, eyes, type Animal } from "./animals.ts";
import { creatureGestures, hopClips, lunge, cycle, shift, turn, type Clip, type Euler } from "./clips.ts";
import { block, box, dome, hull, lathe, move, prism, scale, turnX, turnY, turnZ, type Part, type Vec3 } from "./geometry.ts";
import type { RigNode } from "./glb.ts";
import type { Colour } from "./palette.ts";

/** The same rig, bigger or smaller, its clips' heights with it. */
export function sized({ rig, clips }: Animal, s: number): Animal {
  const grow = (n: RigNode): RigNode => ({
    ...n, ...(n.at ? { at: n.at.map((v) => v * s) as unknown as Vec3 } : {}),
    parts: n.parts.map((p) => scale(p, s, s, s)), children: n.children?.map(grow),
  });
  return { rig: grow(rig), clips: clips.map((c) => ({ ...c, tracks: c.tracks.map((t) => (t.path === "translation" ? { ...t, values: t.values.map((v) => v * s) } : t)) })) };
}

interface Upright {
  readonly name: string;
  readonly legs: number;
  readonly leg: (side: number) => readonly Part[];
  readonly body: readonly Part[];
  readonly bodyHeight: number;
  readonly head: readonly Part[];
  /** Where an arm hangs from: out from the middle, up the body, forward. */
  readonly shoulder: readonly [number, number, number];
  readonly arm: (side: number) => readonly Part[];
  readonly hip: number;
  readonly pace?: number;
  readonly hop?: number;
}

/** Something that walks on two legs: its feet on the ground, a body, a head and two arms. */
function upright(u: Upright): Animal {
  const [ax, ay, az] = u.shoulder;
  const rig: RigNode = { name: u.name, parts: [], children: [{
    name: "body", at: [0, u.legs, 0], parts: u.body, children: [
      ...[1, -1].map((s) => ({ name: s > 0 ? "leg-left" : "leg-right", at: [s * u.hip, 0.02, 0] as const, parts: u.leg(s) })),
      ...[1, -1].map((s) => ({ name: s > 0 ? "arm-left" : "arm-right", at: [s * ax, ay, az] as const, parts: u.arm(s) })),
      { name: "head", at: [0, u.bodyHeight, 0], parts: u.head },
    ],
  }] };
  return { rig, clips: [
    ...hopClips({ body: "body", head: "head", legs: ["leg-left", "leg-right"], arms: ["arm-left", "arm-right"], bodyY: u.legs, pace: u.pace ?? 0.45, hop: u.hop ?? 0.07 }),
    ...creatureGestures({ head: "head", body: "body", left: "arm-left", right: "arm-right" }),
  ] };
}

/** Hats, scarves and tools, in the space of a bunny's head (its crown at about 0.25) or body. */
const HATS = {
  straw: () => [move(prism(12, 0.21, 0.025, "straw"), 0, 0.235, 0), move(dome(0.12, 0.1, "straw", 10, 3), 0, 0.25, 0), move(prism(12, 0.125, 0.03, "cloth-rose"), 0, 0.255, 0)],
  toque: () => [move(prism(10, 0.12, 0.09, "white", 0.13), 0, 0.23, 0), move(dome(0.16, 0.12, "white", 10, 3), 0, 0.3, 0)],
  nightcap: () => [move(prism(10, 0.14, 0.05, "white"), 0, 0.22, 0), move(turnZ(prism(8, 0.125, 0.24, "dusk-blue", 0.02), -0.7), 0, 0.25, 0), block(0.06, 0.06, 0.06, "white", 0.17, 0.4, 0, 0.02)],
  paper: () => [move(prism(8, 0.13, 0.09, "blossom", 0.11), 0, 0.23, 0), move(prism(8, 0.135, 0.03, "white"), 0, 0.23, 0)],
  goggles: () => [block(0.29, 0.03, 0.26, "timber", 0, 0.185, 0, 0.008), ...[-0.055, 0.055].map((x) => move(turnX(prism(8, 0.045, 0.03, "carrot"), Math.PI / 2), x, 0.2, 0.13))],
} satisfies Record<string, () => Part[]>;

interface BunnyLook {
  readonly coat: Colour;
  readonly shirt: Colour;
  readonly hat?: keyof typeof HATS;
  readonly apron?: Colour;
  readonly scarf?: Colour;
  readonly size?: number;
  /** Ears that flop, for the sad and the grumpy. */
  readonly lop?: boolean;
  /** Eyebrows drawn down. */
  readonly cross?: boolean;
  /** Eyes shut. */
  readonly asleep?: boolean;
  readonly pace?: number;
}

/** A bunny who walks upright in clothes: a big head, long ears, a round tail. */
export function bunny(look: BunnyLook): Animal {
  const { coat, shirt } = look;
  const ear = (s: number): Part[] => {
    const parts = [block(0.075, 0.26, 0.045, coat, 0, 0, 0, 0.02), block(0.04, 0.19, 0.012, "ear-pink", 0, 0.03, 0.022, 0.005)];
    return parts.map((p) => (look.lop ? move(turnZ(p, s * -2.5), s * 0.11, 0.23, 0) : move(turnZ(p, s * -0.16), s * 0.07, 0.2, -0.02)));
  };
  const face = look.asleep
    ? [-1, 1].map((s) => block(0.055, 0.012, 0.012, "eye", s * 0.07, 0.13, 0.133, 0.002))
    : [...eyes(0.13, 0.115, 0.135, 0.04), ...[-1, 1].map((s) => block(0.012, 0.012, 0.008, "white", s * 0.0715 + 0.008, 0.14, 0.144, 0))];
  return sized(upright({
    name: "bunny", legs: 0.13, hip: 0.06, bodyHeight: 0.21, pace: look.pace, hop: 0.09,
    leg: () => [block(0.075, 0.11, 0.075, coat, 0, -0.12, 0, 0.015), block(0.085, 0.045, 0.16, coat, 0, -0.15, 0.035, 0.018)],
    body: [
      block(0.23, 0.22, 0.18, shirt, 0, 0, 0, 0.05), move(dome(0.055, 0.1, "white", 8, 3), 0, 0.03, -0.12),
      ...(look.apron ? [block(0.17, 0.17, 0.012, look.apron, 0, 0.0, 0.092, 0.004)] : []),
      ...(look.scarf ? [block(0.25, 0.05, 0.21, look.scarf, 0, 0.175, 0, 0.02), block(0.055, 0.13, 0.02, look.scarf, 0.06, 0.07, 0.1, 0.006)] : []),
    ],
    shoulder: [0.125, 0.18, 0],
    arm: (s) => [move(turnZ(block(0.06, 0.15, 0.065, shirt, 0, -0.14, 0, 0.018), s * 0.18), 0, 0, 0), block(0.055, 0.05, 0.06, coat, s * 0.028, -0.18, 0, 0.018)],
    head: [
      block(0.29, 0.24, 0.25, coat, 0, 0, 0, 0.07), block(0.13, 0.075, 0.05, "white", 0, 0.03, 0.115, 0.02), block(0.035, 0.024, 0.02, "ear-pink", 0, 0.09, 0.155, 0.006),
      block(0.036, 0.03, 0.01, "white", 0, 0.012, 0.135, 0.002), ...face, ...[-1, 1].flatMap(ear),
      ...(look.cross ? [-1, 1].map((s) => move(turnZ(box(0.075, 0.02, 0.014, "timber", 0.003), s * 0.4), s * 0.07, 0.18, 0.13)) : []),
      ...(look.hat ? HATS[look.hat]() : []),
    ],
  }), look.size ?? 1.05);
}

/** Madame Tomme: a mouse with round ears, a long tail, and an apron the colour of cheese. */
export function mouse(): Animal {
  const coat: Colour = "mouse";
  return sized(upright({
    name: "mouse", legs: 0.1, hip: 0.055, bodyHeight: 0.21,
    leg: () => [block(0.055, 0.09, 0.055, coat, 0, -0.1, 0, 0.012), block(0.065, 0.035, 0.12, "ear-pink", 0, -0.12, 0.03, 0.012)],
    body: [block(0.23, 0.22, 0.19, "cloth-teal", 0, 0, 0, 0.055), block(0.17, 0.17, 0.012, "cheese", 0, 0, 0.097, 0.004), ...[[0, -0.12], [0.02, -0.2], [0.07, -0.27]].map(([x, z], i) => block(0.03, 0.03, 0.1, "ear-pink", x, 0.02 + i * 0.03, z, 0.01))],
    shoulder: [0.125, 0.18, 0],
    arm: (s) => [move(turnZ(block(0.055, 0.14, 0.06, "cloth-teal", 0, -0.13, 0, 0.015), s * 0.18), 0, 0, 0), block(0.045, 0.045, 0.05, "ear-pink", s * 0.026, -0.165, 0, 0.012)],
    head: [
      block(0.24, 0.2, 0.22, coat, 0, 0, 0, 0.06), hull([[-0.07, 0.02, 0.1], [0.07, 0.02, 0.1], [-0.06, 0.12, 0.1], [0.06, 0.12, 0.1], [0, 0.05, 0.21]], coat), block(0.035, 0.03, 0.03, "ear-pink", 0, 0.045, 0.2, 0.01),
      ...eyes(0.12, 0.125, 0.11, 0.035), ...[-1, 1].flatMap((s) => [move(turnX(prism(12, 0.095, 0.03, coat), Math.PI / 2), s * 0.12, 0.23, -0.02), move(turnX(prism(12, 0.065, 0.012, "ear-pink"), Math.PI / 2), s * 0.12, 0.23, 0.012)]),
      move(prism(10, 0.1, 0.03, "white"), 0, 0.19, 0), move(dome(0.09, 0.06, "white", 10, 3), 0, 0.21, 0),
    ],
  }), 1.05);
}

interface MushroomLook {
  readonly cap: Colour;
  readonly spots: Colour;
  readonly stem?: Colour;
  readonly tall?: boolean;
  readonly bow?: Colour;
  readonly size?: number;
}

/** One of the mushroom people: a face on the stem, under a wide spotted cap. */
export function mushroom({ cap, spots, stem = "mushroom-stem", tall = false, bow, size = 1.1 }: MushroomLook): Animal {
  const h = tall ? 0.36 : 0.28;
  const dots = [[0, 0.125, 0.1], [0.14, 0.085, 0.06], [-0.14, 0.085, 0.06], [0.09, 0.1, -0.11], [-0.09, 0.1, -0.11], [0, 0.17, 0]].map(([x, y, z]) => move(dome(0.042, 0.05, spots, 7, 2), x * 1.12, y + 0.012, z * 1.12));
  return sized(upright({
    name: "mushroom", legs: 0.07, hip: 0.055, bodyHeight: h - 0.02, pace: 0.5, hop: 0.05,
    leg: () => [block(0.07, 0.07, 0.09, stem, 0, -0.09, 0.012, 0.02)],
    body: [move(lathe([[0.11, 0], [0.135, 0.05], [0.115, h * 0.7], [0.1, h]], 10, stem), 0, 0, 0), ...eyes(0.09, h * 0.55, 0.112, 0.034), block(0.05, 0.014, 0.012, "cloth-red", 0, h * 0.4, 0.124, 0.004),
      ...[-1, 1].map((s) => block(0.03, 0.018, 0.008, "ear-pink", s * 0.075, h * 0.43, 0.112, 0.003)),
      ...(bow ? [...[-1, 1].map((s) => move(turnZ(prism(3, 0.04, 0.02, bow), 0), s * 0.035, h * 0.14, 0.13)), block(0.02, 0.025, 0.02, bow, 0, h * 0.15, 0.135, 0.004)] : [])],
    shoulder: [0.115, h * 0.55, 0],
    arm: (s) => [move(turnZ(block(0.04, 0.11, 0.045, stem, 0, -0.1, 0, 0.015), s * 0.35), 0, 0, 0)],
    head: [move(lathe([[0.08, 0.03], [0.21, 0.02], [0.225, 0.06], [0.18, 0.13], [0.09, 0.19], [0, 0.205]], 12, cap), 0, 0, 0), ...dots],
  }), size);
}

interface HorseLook {
  readonly name: string;
  readonly coat: Colour;
  readonly mane: readonly [Colour, Colour];
  readonly horn?: boolean;
  readonly wings?: Colour;
  readonly wears?: readonly Part[];
  /** On its head. */
  readonly hat?: readonly Part[];
  readonly size?: number;
}

/** A unicorn or a pegasus: small, round and long-lashed, with a two-coloured mane. */
export function horse(look: HorseLook): Animal {
  const { coat, mane: [one, two] } = look;
  const wing = (s: number): Part[] => look.wings ? [0, 1, 2].map((i) => move(turnZ(turnX(block(0.03, 0.09, 0.26 - i * 0.05, look.wings!, 0, 0, -0.08, 0.012), 0.35), s * -0.5), s * (0.15 + i * 0.045), 0.17 + i * 0.075, -0.02 - i * 0.02)) : [];
  const head: Part[] = [
    move(turnX(block(0.14, 0.24, 0.13, coat, 0, 0, 0, 0.035), 0.35), 0, -0.04, -0.02), // the neck
    block(0.19, 0.18, 0.21, coat, 0, 0.17, 0.1, 0.05), block(0.13, 0.11, 0.1, coat, 0, 0.17, 0.21, 0.035), ...[-0.03, 0.03].map((x) => block(0.016, 0.016, 0.01, "nose", x, 0.225, 0.258, 0.002)),
    ...eyes(0.12, 0.25, 0.203, 0.035), ...[-1, 1].map((s) => move(turnZ(prism(4, 0.035, 0.09, coat, 0.004), s * -0.2), s * 0.07, 0.34, 0.06)),
    ...[0, 1, 2, 3].map((i) => block(0.06, 0.1, 0.075, i % 2 ? two : one, 0, 0.3 - i * 0.095, -0.02 - i * 0.045, 0.02)), block(0.07, 0.06, 0.09, one, 0.015, 0.335, 0.12, 0.02),
    ...(look.horn ? [0, 1, 2].map((i) => move(turnX(prism(6, 0.03 - i * 0.008, 0.075, "horn-gold", 0.024 - i * 0.008), 0.25), 0, 0.345 + i * 0.066, 0.135 + i * 0.017)) : []),
    ...(look.hat ?? []),
  ];
  const { rig, clips } = quadruped({
    name: look.name, body: [0.24, 0.22, 0.42], legLength: 0.2, legWidth: 0.075, coat, hoof: one, head, neck: 0.75,
    tail: [0, 1, 2].map((i) => block(0.06, 0.1, 0.06, i % 2 ? two : one, 0, -0.08 - i * 0.07, -0.04 - i * 0.025, 0.02)),
    extras: [...[-1, 1].flatMap(wing), ...(look.wears ?? [])], stride: 0.5, pace: 0.6,
  });
  return sized({ rig, clips: [...clips, ...creatureGestures({ head: "head", body: "body", left: "leg-front-left", right: "leg-front-right", fours: true })] }, look.size ?? 1.15);
}

/** A sheriff's hat, and a mayor's top hat, for a unicorn (round the horn). */
const stetson = (): Part[] => [move(prism(12, 0.17, 0.02, "leather"), 0, 0.345, 0.07), move(prism(10, 0.1, 0.09, "leather", 0.08), 0, 0.36, 0.07), move(prism(10, 0.103, 0.02, "timber"), 0, 0.365, 0.07)];
const sash = (): Part[] => (["mid-blue", "white", "flag-red"] as const).map((c, i) => block(0.255, 0.235, 0.035, c, 0, -0.004, 0.08 + i * 0.035, 0.01));

/** A dragon: round-bellied, short-winged, with a row of soft spikes; a child, or (bigger) his mother. */
export function dragon({ coat, wing, size }: { coat: Colour; wing: Colour; size: number }): Animal {
  const flap = (s: number): Part => {
    const x = s * 0.1;
    return hull([[x, 0.17, 0.06], [x, 0.17, -0.1], [s * 0.34, 0.4, -0.04], [s * 0.36, 0.26, -0.2], [s * 0.22, 0.2, -0.18], [x, 0.19, 0.05]], wing);
  };
  const head: Part[] = [
    move(turnX(block(0.13, 0.16, 0.12, coat, 0, 0, 0, 0.035), 0.3), 0, -0.05, -0.01), block(0.22, 0.18, 0.2, coat, 0, 0.09, 0.08, 0.055), block(0.17, 0.1, 0.11, coat, 0, 0.09, 0.2, 0.035), block(0.15, 0.03, 0.1, "dragon-belly", 0, 0.08, 0.2, 0.012),
    ...[-0.04, 0.04].map((x) => block(0.02, 0.016, 0.012, "nose", x, 0.16, 0.253, 0.003)), ...eyes(0.15, 0.185, 0.175, 0.042),
    ...[-1, 1].map((s) => move(turnX(prism(5, 0.028, 0.1, "horn", 0.006), -0.5), s * 0.065, 0.255, 0.04)), ...[0, 1].map((i) => move(prism(4, 0.035, 0.07, wing, 0), 0, 0.25 - i * 0.1, -0.03 - i * 0.05)),
  ];
  const { rig, clips } = quadruped({
    name: "dragon", body: [0.26, 0.23, 0.36], legLength: 0.11, legWidth: 0.09, coat, hoof: "horn", head, neck: 0.75,
    tail: [block(0.13, 0.12, 0.16, coat, 0, -0.17, -0.06, 0.035), block(0.09, 0.08, 0.16, coat, 0, -0.17, -0.19, 0.025), move(turnX(prism(4, 0.06, 0.1, wing, 0), -Math.PI / 2), 0, -0.13, -0.26)],
    extras: [block(0.2, 0.14, 0.05, "dragon-belly", 0, 0.01, 0.165, 0.02), ...[0.1, -0.02, -0.14].map((z) => move(prism(4, 0.04, 0.08, wing, 0), 0, 0.215, z)), flap(1), flap(-1)], stride: 0.5, pace: 0.5,
  });
  return sized({ rig, clips: [...clips, ...creatureGestures({ head: "head", body: "body", left: "leg-front-left", right: "leg-front-right", fours: true })] }, size);
}

// Monsters without Kenney's rig.

/** A jelly: a wobbling pink dome with a silly face. */
export function jelly(): Animal {
  const rig: RigNode = { name: "jelly", parts: [], children: [{ name: "body", at: [0, 0, 0], parts: [move(lathe([[0.25, 0], [0.27, 0.05], [0.262, 0.13], [0.24, 0.21]], 12, "jelly-pink"), 0, 0, 0)], children: [
    { name: "top", at: [0, 0.2, 0], parts: [move(lathe([[0.242, 0], [0.2, 0.1], [0.12, 0.17], [0, 0.2]], 12, "jelly-pink"), 0, 0, 0), ...eyes(0.16, 0.03, 0.225, 0.055), block(0.1, 0.03, 0.02, "cloth-maroon", 0, -0.04, 0.24, 0.008), move(dome(0.045, 0.05, "ruby", 8, 3), 0, 0.185, 0)] },
  ] }] };
  const wobble = (d: number, size: number) => turn("top", cycle(d, 8, (p) => [Math.sin(p * Math.PI * 2) * size, 0, Math.cos(p * Math.PI * 2) * size] as Euler));
  return { rig, clips: [
    { name: "idle", tracks: [wobble(1.6, 0.07)] },
    { name: "walk", tracks: [wobble(0.6, 0.16), shift("body", cycle(0.6, 8, (p) => [0, Math.abs(Math.sin(p * Math.PI)) * 0.1, 0] as [number, number, number]))] },
    lunge("body"), { name: "emote-no", tracks: [wobble(0.35, 0.35)] },
  ] };
}

/** A will-o'-the-wisp: a pale blue flame that floats, with two round eyes. */
export function wisp(): Animal {
  const flame = (r: number, h: number, colour: Colour): Part => lathe([[r * 0.35, 0], [r, h * 0.22], [r * 0.85, h * 0.45], [r * 0.4, h * 0.75], [0, h]], 9, colour);
  const rig: RigNode = { name: "wisp", parts: [], children: [{ name: "body", at: [0, 0.22, 0], parts: [flame(0.17, 0.5, "wisp-blue"), move(flame(0.13, 0.32, "wisp-pale"), 0, 0.01, 0.05), ...eyes(0.1, 0.14, 0.165, 0.045)], children: [
    { name: "spark-left", at: [0.2, 0.18, 0], parts: [flame(0.035, 0.1, "wisp-blue")] }, { name: "spark-right", at: [-0.2, 0.08, 0.05], parts: [flame(0.03, 0.08, "wisp-pale")] },
  ] }] };
  const float = (d: number, by: number) => shift("body", cycle(d, 12, (p) => [0, 0.22 + Math.sin(p * Math.PI * 2) * by, 0] as [number, number, number]));
  const lean = (d: number, x: number) => turn("body", cycle(d, 8, (p) => [x, Math.sin(p * Math.PI * 2) * 0.25, 0] as Euler));
  return { rig, clips: [{ name: "idle", tracks: [float(2, 0.05), lean(4, 0)] }, { name: "walk", tracks: [float(0.8, 0.04), lean(0.8, 0.3)] }, lunge("body"), { name: "emote-no", tracks: [turn("body", [[0, [0, 0, 0]], [0.2, [0, 1.6, 0]], [0.4, [0, 3.1, 0]], [0.6, [0, 4.7, 0]], [0.8, [0, 6.28, 0]]])] }] };
}

/** The dream realm's people (app/models/pali/npcs/ga_*.yml, by file name). */
export const CREATURES: Readonly<Record<string, () => Animal>> = {
  // Lapin-Perdu
  ga_pompon: () => bunny({ coat: "bunny-white", shirt: "dusk-blue", scarf: "carrot" }),
  ga_biscotte: () => bunny({ coat: "bunny-brown", shirt: "cream", scarf: "mane-pink" }),
  ga_noisette: () => bunny({ coat: "bunny-gold", shirt: "blossom", size: 0.72 }),
  ga_mirabelle: () => bunny({ coat: "bunny-white", shirt: "lilac", hat: "straw" }),
  ga_levain: () => bunny({ coat: "bunny-brown", shirt: "white", hat: "toque", apron: "cream", asleep: true, size: 1.15 }),
  ga_tomme: mouse,
  ga_eglantine: () => horse({ name: "unicorn", coat: "unicorn-white", mane: ["mane-pink", "lilac"], horn: true }),
  // The road and the forest
  ga_braisillon: () => dragon({ coat: "dragon-green", wing: "dragon-wing", size: 0.95 }),
  ga_fournaise: () => dragon({ coat: "dragon-red", wing: "dragon-wing", size: 2.1 }),
  // Toulapin
  ga_vanille: () => bunny({ coat: "bunny-gold", shirt: "blossom", hat: "paper", apron: "white" }),
  ga_grognon: () => bunny({ coat: "bunny-grey", shirt: "cloth-green", lop: true, cross: true }),
  ga_turbo: () => bunny({ coat: "bunny-white", shirt: "flag-red", hat: "goggles", size: 0.95, pace: 0.25 }),
  // Les Quatre-Vents, Oreillac, Chanterelle-sous-Bois
  ga_zephyr: () => horse({ name: "pegasus", coat: "feather", mane: ["dusk-blue", "white"], wings: "white", size: 1.25 }),
  ga_galopin: () => horse({ name: "unicorn", coat: "unicorn-tan", mane: ["sal", "sal-light"], horn: true, hat: stetson() }),
  ga_aurore: () => horse({ name: "unicorn", coat: "unicorn-white", mane: ["mane-blue", "dusk-blue"], horn: true, wears: sash() }),
  ga_girolle: () => mushroom({ cap: "mushroom-gold", spots: "cream", bow: "lilac" }),
  ga_cep: () => mushroom({ cap: "sal-light", spots: "straw", tall: true, bow: "cloth-red", size: 1.2 }),
};

/** Creatures that only live there (catalogue animals/<name>). */
export const HERDS: Readonly<Record<string, () => Animal>> = {
  pegasus: () => horse({ name: "pegasus", coat: "white", mane: ["mane-blue", "blossom"], wings: "feather" }),
  lapereau: () => bunny({ coat: "bunny-brown", shirt: "mint", size: 0.7 }),
  champignon: () => mushroom({ cap: "mushroom-red", spots: "white", size: 0.8 }),
};

export const MONSTERS: Readonly<Record<string, () => Animal>> = { gelee: jelly, "feu-follet": wisp };

/** Monsters that are Kenney's, repainted: Mini Dungeon's orc, a goblin here, and Mini Characters' zombie, in pyjamas. */
export const REPAINTED_MONSTERS: Readonly<Record<string, { source: string; colours: Readonly<Record<string, Colour>>; extras?: Readonly<Record<string, readonly Part[]>>; scale: number }>> = {
  gobelin: { source: "dungeon/character-orc", scale: 0.85, colours: { c7r3: "night-trunk", c1r2: "cloth-khaki", c9r2: "goblin-green", c11r2: "flame", c15r3: "white" } },
  zombie: {
    source: "characters/character-zombie", scale: 0.95,
    colours: { c5r3: "dusk-blue", c9r2: "zombie-green", c3r3: "dusk-blue", c1r2: "white", c3r2: "white", c7r3: "night-trunk", c1r3: "eye", c5r2: "cloth-maroon" },
    extras: { head: [move(box(0.4, 0.07, 0.32, "white", 0.03), 0, 0.23, 0), move(turnZ(prism(8, 0.17, 0.3, "dusk-blue", 0.02), -0.75), 0, 0.28, 0), block(0.08, 0.08, 0.08, "white", 0.24, 0.46, 0, 0.025)] },
  },
};
