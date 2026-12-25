// Pali's animals as rigs of rigid parts (pure): Kāḷī the black goat, a
// zebu cow, a village dog, a house crow and a hen. Each faces +z like Kenney's
// characters, its feet on y = 0, with idle, walk and graze clips.
import { animalClips, birdClips, type Clip } from "./clips.ts";
import { box, hull, move, prism, turnX, turnY, turnZ, type Part } from "./geometry.ts";
import type { Colour } from "./palette.ts";
import type { RigNode } from "./glb.ts";

export interface Animal {
  readonly rig: RigNode;
  readonly clips: readonly Clip[];
}

export interface Quadruped {
  readonly name: string;
  readonly body: readonly [number, number, number]; // width, height, length
  readonly legLength: number;
  readonly legWidth: number;
  readonly coat: Colour;
  readonly legs?: Colour;
  readonly hoof: Colour;
  readonly head: readonly Part[];
  /** Where the head hangs from: up the body's front, as a fraction of its height. */
  readonly neck: number;
  readonly tail: readonly Part[];
  readonly extras?: readonly Part[];
  readonly stride: number;
  readonly pace: number;
}

const LEGS = ["leg-front-left", "leg-front-right", "leg-back-left", "leg-back-right"];

export function quadruped(q: Quadruped): Animal {
  const [w, h, l] = q.body;
  const leg = (name: string, x: number, z: number): RigNode => ({
    name,
    at: [x, 0.02, z],
    parts: [
      move(box(q.legWidth, q.legLength - 0.01, q.legWidth, q.legs ?? q.coat, 0.012), 0, -q.legLength + 0.01, 0),
      move(box(q.legWidth * 1.05, 0.04, q.legWidth * 1.1, q.hoof, 0.008), 0, -q.legLength - 0.02, 0),
    ],
  });
  const lx = w / 2 - q.legWidth / 2 - 0.005, lz = l / 2 - q.legWidth / 2 - 0.02;
  const rig: RigNode = {
    name: q.name,
    parts: [],
    children: [{
      name: "body",
      at: [0, q.legLength, 0],
      parts: [box(w, h, l, q.coat, 0.04), ...(q.extras ?? [])],
      children: [
        leg(LEGS[0], lx, lz), leg(LEGS[1], -lx, lz), leg(LEGS[2], lx, -lz), leg(LEGS[3], -lx, -lz),
        { name: "head", at: [0, h * q.neck, l / 2 - 0.02], parts: q.head },
        { name: "tail", at: [0, h * 0.85, -l / 2], parts: q.tail },
      ],
    }],
  };
  return { rig, clips: animalClips({ legs: LEGS, body: "body", head: "head", tail: "tail", bodyY: q.legLength, stride: q.stride, pace: q.pace }) };
}

/** Two eyes on the front of a head of half-width hw, at height y and depth z. */
export function eyes(hw: number, y: number, z: number, size = 0.025): Part[] {
  return [-1, 1].map((s) => move(box(size, size, 0.012, "eye", 0.004), s * hw * 0.55, y, z));
}

/** Kāḷī ("Blackie"): a small black goat with swept-back horns, ears out sideways and a beard. */
export function goat(): Animal {
  const coat: Colour = "goat-black";
  const head = [
    move(box(0.15, 0.15, 0.2, coat, 0.03), 0, 0.02, 0.07), // skull and muzzle
    move(box(0.1, 0.08, 0.06, "goat-brown", 0.02), 0, 0.02, 0.18), // the muzzle's end
    ...eyes(0.075, 0.12, 0.17),
    ...[-1, 1].map((s) => move(turnZ(box(0.1, 0.035, 0.05, coat, 0.01), s * -0.35), s * 0.1, 0.1, 0.06)), // ears
    ...[-1, 1].map((s) => move(turnX(prism(4, 0.022, 0.13, "horn", 0.008), -0.9), s * 0.04, 0.15, 0.06)), // horns
    move(prism(4, 0.025, 0.07, coat, 0.005), 0, -0.07, 0.15), // beard
  ];
  return quadruped({
    name: "goat", body: [0.2, 0.17, 0.38], legLength: 0.2, legWidth: 0.05, coat, hoof: "beak",
    head: head.map((p) => move(p, 0, 0.05, 0)), neck: 0.75,
    tail: [move(turnX(box(0.04, 0.09, 0.03, coat, 0.01), -0.6), 0, 0, 0)],
    stride: 0.5, pace: 0.55,
  });
}

/** A zebu cow: pale, with a hump on her shoulders, a dewlap, horns curving up and a tasselled tail. */
export function cow(): Animal {
  return zebu("cow", "cow", "cow-grey", 1);
}

/** A plough ox (Māgha has a pair): a grey zebu bullock, bigger than a cow, with a taller, darker hump. */
export function ox(): Animal {
  return zebu("ox", "cow-grey", "rock-dark", 1.12);
}

function zebu(name: string, coat: Colour, dark: Colour, size: number): Animal {
  const head = [
    move(box(0.2, 0.2, 0.26, coat, 0.04), 0, 0, 0.1),
    move(box(0.17, 0.1, 0.07, "pink", 0.02), 0, -0.02, 0.24),
    ...eyes(0.1, 0.12, 0.23, 0.03),
    ...[-1, 1].map((s) => move(turnZ(box(0.12, 0.04, 0.06, dark, 0.012), s * -0.25), s * 0.15, 0.12, 0.06)),
    ...[-1, 1].map((s) => move(turnZ(prism(4, 0.028, 0.12, "horn", 0.012), s * -0.35), s * 0.07, 0.18, 0.04)),
  ];
  const tail = [move(box(0.03, 0.24, 0.03, coat, 0.008), 0, -0.24, -0.01), move(box(0.05, 0.07, 0.05, dark, 0.01), 0, -0.3, -0.01)];
  return quadruped({
    name, body: [0.32 * size, 0.25 * size, 0.66 * size], legLength: 0.27 * size, legWidth: 0.075 * size, coat, legs: coat, hoof: "rock-dark",
    head: head.map((p) => move(p, 0, 0.02, 0.02)), neck: 0.62,
    tail,
    extras: [
      move(box(0.22 * size, 0.12 * size * size, 0.18 * size, dark, 0.04), 0, 0.24 * size, 0.18 * size), // the hump
      move(box(0.1 * size, 0.12 * size, 0.16 * size, coat, 0.03), 0, -0.07 * size, 0.24 * size), // the dewlap
    ],
    stride: 0.4, pace: 0.8,
  });
}

/** A village dog: tan, short-coated, ears up, its tail curled over its back. */
export function dog(): Animal {
  const coat: Colour = "dog";
  const head = [
    move(box(0.15, 0.14, 0.15, coat, 0.03), 0, 0, 0.05),
    move(box(0.08, 0.07, 0.09, "dog-light", 0.02), 0, -0.02, 0.15),
    move(box(0.035, 0.03, 0.02, "nose", 0.008), 0, 0.0, 0.2),
    ...eyes(0.07, 0.07, 0.125),
    ...[-1, 1].map((s) => move(prism(4, 0.035, 0.08, coat, 0.004), s * 0.045, 0.13, 0.04)),
  ];
  return quadruped({
    name: "dog", body: [0.16, 0.15, 0.34], legLength: 0.17, legWidth: 0.045, coat, hoof: "dog-light",
    head: head.map((p) => move(p, 0, 0.07, 0)), neck: 0.7,
    tail: [move(turnX(box(0.035, 0.14, 0.035, coat, 0.01), -0.4), 0, 0, 0), move(turnX(box(0.035, 0.06, 0.035, "dog-light", 0.01), 0.6), 0, 0.12, -0.05)],
    stride: 0.6, pace: 0.4,
  });
}

/** A house crow: black, with its grey hood, standing on two thin legs. */
export function crow(): Animal {
  const body: Part[] = [
    move(box(0.1, 0.09, 0.16, "crow", 0.025), 0, 0, 0),
    ...[-1, 1].map((s) => move(turnY(box(0.02, 0.07, 0.15, "crow", 0.008), s * 0.05), s * 0.055, 0.01, -0.02)), // wings
    move(turnX(box(0.06, 0.02, 0.1, "crow", 0.006), -0.35), 0, 0.06, -0.12), // tail
  ];
  const head: Part[] = [
    move(box(0.085, 0.08, 0.085, "crow-grey", 0.02), 0, 0, 0.01),
    move(box(0.07, 0.03, 0.04, "crow", 0.008), 0, 0.055, 0.02), // the black cap
    move(hull([[-0.015, 0, 0], [0.015, 0, 0], [0, 0.02, 0], [0, 0.008, 0.06]], "beak"), 0, 0.025, 0.05),
    ...eyes(0.04, 0.045, 0.055, 0.015),
  ];
  const leg = (name: string, x: number): RigNode => ({
    name, at: [x, 0.0, 0.0],
    parts: [move(box(0.012, 0.06, 0.012, "beak", 0), 0, -0.06, 0), move(box(0.03, 0.008, 0.04, "beak", 0), 0, -0.064, 0.01)],
  });
  const bodyY = 0.064;
  const rig: RigNode = {
    name: "crow", parts: [],
    children: [{
      name: "body", at: [0, bodyY, 0], parts: body,
      children: [leg("leg-left", 0.025), leg("leg-right", -0.025), { name: "head", at: [0, 0.07, 0.07], parts: head }],
    }],
  };
  return { rig, clips: birdClips({ body: "body", head: "head", legs: ["leg-left", "leg-right"], bodyY }) };
}

/** A hen: russet, round, with a red comb, pecking about. */
export function hen(): Animal {
  const body: Part[] = [
    move(box(0.17, 0.16, 0.24, "hen-red", 0.05), 0, 0, 0),
    ...[-1, 1].map((s) => move(box(0.025, 0.1, 0.17, "goat-brown", 0.01), s * 0.09, 0.03, -0.01)), // wings
    ...[-0.03, 0, 0.03].map((x) => move(turnX(box(0.025, 0.14, 0.04, "goat-black", 0.008), -0.5), x, 0.1, -0.1)), // tail
  ];
  const head: Part[] = [
    move(box(0.08, 0.15, 0.08, "hen-red", 0.02), 0, -0.02, 0),
    move(box(0.02, 0.045, 0.07, "flag-red", 0.006), 0, 0.125, 0), // comb
    move(box(0.025, 0.04, 0.02, "flag-red", 0.006), 0, 0.03, 0.05), // wattle
    move(hull([[-0.018, 0, 0], [0.018, 0, 0], [0, 0.022, 0], [0, 0.006, 0.05]], "horn"), 0, 0.075, 0.038),
    ...eyes(0.055, 0.095, 0.038, 0.016),
  ];
  const leg = (name: string, x: number): RigNode => ({
    name, at: [x, 0, 0],
    parts: [move(box(0.016, 0.09, 0.016, "horn", 0), 0, -0.09, 0), move(box(0.05, 0.01, 0.06, "horn", 0), 0, -0.094, 0.012)],
  });
  const bodyY = 0.094;
  const rig: RigNode = {
    name: "hen", parts: [],
    children: [{ name: "body", at: [0, bodyY, 0], parts: body, children: [leg("leg-left", 0.04), leg("leg-right", -0.04), { name: "head", at: [0, 0.13, 0.11], parts: head }] }],
  };
  return { rig, clips: birdClips({ body: "body", head: "head", legs: ["leg-left", "leg-right"], bodyY }) };
}

export const ANIMALS: Readonly<Record<string, () => Animal>> = { goat, cow, ox, dog, crow, hen };
