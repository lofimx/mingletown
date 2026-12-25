// Ground tiles, nature, and the village of the Buddha's time (pure): each a
// list of parts on a 1 × 1 cell, standing on y = 0 (ground tiles lie just
// below it), doors and fronts towards +z.
import { around, beam, block, box, dome, hipRoof, lathe, move, prism, turnX, turnY, wheel, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";

// Ground: a slab whose top is y = 0, with a little detail.

const slab = (colour: Colour, b = 0.012): Part => move(box(1, 0.08, 1, colour, b), 0, -0.08, 0);

const tuft = (x: number, z: number, colour: Colour = "grass-dark"): Part[] => [
  move(turnY(prism(3, 0.035, 0.07, colour, 0), 0.3), x, -0.005, z),
  move(turnY(prism(3, 0.03, 0.05, colour, 0), 1.2), x + 0.04, -0.005, z + 0.02),
];

export const ground: Record<string, () => Part[]> = {
  "ground/grass": () => [slab("grass"), ...tuft(-0.25, 0.2), ...tuft(0.28, -0.3)],
  "ground/earth": () => [slab("earth"), block(0.05, 0.025, 0.04, "rock", 0.2, -0.01, 0.25, 0.008), block(0.04, 0.02, 0.05, "rock-dark", -0.3, -0.01, -0.15, 0.008)],
  "ground/path": () => [slab("path"), block(0.04, 0.02, 0.035, "earth", -0.2, -0.01, 0.3, 0.006)],
  "ground/meadow": () => [slab("meadow"), ...tuft(0.2, 0.25, "grass-dark"), block(0.035, 0.03, 0.035, "flower", -0.25, -0.005, -0.2, 0.008), block(0.03, 0.03, 0.03, "white", -0.18, -0.005, -0.28, 0.008)],
  // Fired bricks in a running bond, on mortar.
  "ground/courtyard": () => {
    const bricks: Part[] = [move(box(1, 0.06, 1, "plaster", 0.01), 0, -0.08, 0)];
    for (let row = 0; row < 4; row++) {
      const z = -0.375 + row * 0.25, shift = row % 2 ? 0.25 : 0;
      for (const x of [-0.5, 0, 0.5, 1].map((v) => v - 0.25 + shift)) {
        const left = Math.max(-0.5, x - 0.24), right = Math.min(0.5, x + 0.24);
        if (right - left > 0.05) bricks.push(block(right - left, 0.025, 0.23, "terracotta", (left + right) / 2, -0.025, z, 0.008));
      }
    }
    return bricks;
  },
  "ground/paving": () => [move(box(1, 0.06, 1, "rock", 0.01), 0, -0.08, 0),
    ...[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([x, z]) => block(0.48, 0.025, 0.48, "concrete", x, -0.025, z, 0.012))],
  "ground/terrace": () => [move(box(1, 0.08, 1, "stone-light", 0.02), 0, -0.08, 0), block(0.3, 0.004, 0.2, "stone", 0.15, 0, -0.2, 0.002)],
};

// Nature.

/** A broadleaf tree (a mango or a neem): a stout trunk and a chunky crown. */
export function tree(): Part[] {
  const crown = lathe([[0.22, 0], [0.4, 0.1], [0.44, 0.28], [0.36, 0.46], [0.16, 0.58], [0, 0.6]], 8, "leaf");
  return [
    prism(6, 0.075, 0.55, "bark", 0.06),
    move(crown, 0, 0.42, 0),
    move(lathe([[0.15, 0], [0.24, 0.08], [0.22, 0.2], [0, 0.26]], 7, "leaf-light"), 0.18, 0.78, 0.12),
  ];
}

export function flowers(): Part[] {
  const spots: [number, number, Colour][] = [[-0.2, 0.15, "flower"], [0.15, -0.1, "flower-pink"], [0.05, 0.25, "white"], [-0.1, -0.22, "flower"], [0.25, 0.18, "flower-pink"]];
  return spots.flatMap(([x, z, c]) => [
    block(0.015, 0.1, 0.015, "leaf", x, 0, z, 0),
    move(turnY(box(0.07, 0.04, 0.07, c, 0.012), 0.6), x, 0.09, z),
    block(0.025, 0.02, 0.025, "flame", x, 0.125, z, 0.005),
  ]);
}

/** A wooden signboard on a post. */
export function sign(): Part[] {
  return [block(0.07, 0.75, 0.07, "sal", 0, 0, 0, 0.015), block(0.55, 0.3, 0.05, "straw", 0, 0.45, 0.05, 0.02), block(0.6, 0.04, 0.07, "sal", 0, 0.75, 0.05, 0.01)];
}

// The village.

/** A mud house with a whitewashed plinth, a thatched hip roof and a wooden door. */
export function house(): Part[] {
  return [
    block(0.86, 0.1, 0.86, "whitewash", 0, 0, 0, 0.02),
    block(0.78, 0.55, 0.78, "mud", 0, 0.08, 0, 0.03),
    block(0.24, 0.4, 0.04, "sal", 0, 0.1, 0.39, 0.015),
    block(0.3, 0.05, 0.05, "sal-light", 0, 0.5, 0.4, 0.01),
    block(0.04, 0.12, 0.14, "timber", 0.39, 0.32, 0, 0.01), // a small window on the side
    move(hipRoof(1.04, 1.04, 0.42, "thatch"), 0, 0.6, 0),
    move(hipRoof(0.4, 0.4, 0.14, "straw-dark"), 0, 0.92, 0),
  ];
}

/** A village well: a brick ring with a whitewashed lip, a frame, a pulley and a pot on its rope. */
export function well(): Part[] {
  const ring = around(10, 0.3, () => block(0.2, 0.32, 0.1, "brick", 0, 0, 0, 0.015));
  const lip = around(10, 0.3, () => block(0.21, 0.05, 0.13, "whitewash", 0, 0.32, 0, 0.012));
  return [
    ...ring, ...lip,
    move(prism(10, 0.27, 0.02, "water"), 0, 0.2, 0),
    block(0.06, 0.8, 0.06, "sal", -0.34, 0, 0, 0.015), block(0.06, 0.8, 0.06, "sal", 0.34, 0, 0, 0.015),
    block(0.78, 0.06, 0.06, "sal", 0, 0.78, 0, 0.015),
    move(wheel(0.07, 0.04, "sal-light", 8), 0, 0.63, 0),
    block(0.012, 0.3, 0.012, "straw", 0, 0.36, 0.06, 0),
    move(lathe([[0.04, 0], [0.08, 0.05], [0.07, 0.1], [0.035, 0.12]], 8, "clay"), 0, 0.26, 0.06),
  ];
}

/** A potter's wheel: a heavy stone disc on the ground, with clay thrown on it and a stick to spin it. */
export function potterWheel(): Part[] {
  return [
    prism(12, 0.3, 0.07, "stone"),
    move(prism(12, 0.22, 0.025, "stone-light"), 0, 0.07, 0),
    move(lathe([[0.08, 0], [0.11, 0.06], [0.07, 0.14], [0.09, 0.18]], 10, "clay"), 0, 0.095, 0),
    beam([0.22, 0.09, 0.05], [0.42, 0.04, 0.25], 0.025, "sal"),
    block(0.18, 0.05, 0.14, "mud", -0.35, 0, -0.3, 0.02), // a lump of wet clay ready to throw
  ];
}

/** A potter's kiln: a clay dome with a fire mouth. */
export function kiln(): Part[] {
  return [
    prism(10, 0.42, 0.12, "clay-dark"),
    move(dome(0.4, 0.5, "clay", 10, 4), 0, 0.12, 0),
    block(0.18, 0.16, 0.06, "timber", 0, 0.02, 0.38, 0.03),
    move(prism(6, 0.07, 0.08, "clay-dark", 0.05), 0, 0.6, 0),
    ...[[-0.1, 0.45], [0.06, 0.48]].map(([x, z]) => move(turnY(block(0.04, 0.04, 0.2, "sal", 0, 0, 0, 0.01), 0.3), x, 0, z)),
  ];
}

/** A cooking fire: a ring of stones, crossed sticks and flames. */
export function fire(): Part[] {
  return [
    ...around(8, 0.2, () => block(0.09, 0.07, 0.08, "rock", 0, 0, 0, 0.02)),
    move(turnY(beam([-0.15, 0.04, 0], [0.15, 0.04, 0], 0.04, "bark"), 0.5), 0, 0, 0),
    move(turnY(beam([-0.15, 0.04, 0], [0.15, 0.04, 0], 0.04, "bark"), -0.6), 0, 0, 0),
    move(prism(5, 0.1, 0.26, "fire", 0), 0, 0.04, 0),
    move(prism(5, 0.055, 0.18, "flame", 0), 0.02, 0.06, 0.01),
  ];
}

/** Rice in rows on wet earth (walk through it). */
export function field(): Part[] {
  const parts: Part[] = [block(1, 0.03, 1, "earth", 0, 0, 0, 0.01)];
  for (const x of [-0.33, 0, 0.33]) {
    for (const z of [-0.36, -0.12, 0.12, 0.36]) {
      parts.push(move(turnY(prism(4, 0.06, 0.16, "rice", 0.01), (x + z) * 3), x, 0.03, z));
    }
  }
  return parts;
}

/** An ox cart: a plank bed on two big spoked wheels, with its yoke pole resting on the ground. */
export function oxCart(): Part[] {
  const spokes = (x: number) => [0, 1, 2].map((i) => move(turnX(block(0.03, 0.38, 0.03, "sal-light", 0, -0.19, 0, 0.005), (i * Math.PI) / 3), x, 0.2, 0));
  return [
    block(0.5, 0.06, 0.75, "sal", 0, 0.28, 0, 0.015),
    ...[-0.24, 0.24].map((x) => block(0.04, 0.12, 0.75, "sal-light", x, 0.34, 0, 0.01)),
    ...[-0.3, 0.3].flatMap((x) => [move(wheel(0.2, 0.05, "sal", 12), x, 0, 0), move(wheel(0.07, 0.07, "timber", 8), x, 0.13, 0), ...spokes(x)]),
    block(0.62, 0.04, 0.04, "timber", 0, 0.18, 0, 0.01),
    beam([0, 0.3, 0.37], [0, 0.05, 0.85], 0.05, "sal"),
    block(0.5, 0.05, 0.05, "sal", 0, 0.04, 0.82, 0.01),
  ];
}

/** A low wooden stool (pīṭha). */
export function stool(): Part[] {
  return [block(0.36, 0.05, 0.3, "sal", 0, 0.14, 0, 0.012), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => block(0.05, 0.14, 0.05, "sal-light", x * 0.14, 0, z * 0.11, 0.01))];
}

/** A potter's drying rack: two shelves of sal wood with fresh pots and lamps drying in the sun before the kiln. */
export function dryingRack(): Part[] {
  const pot = (x: number, y: number, r: number): Part => move(lathe([[0, 0], [0.7 * r, 0], [r, 0.5 * r], [0.6 * r, 1.1 * r], [0.65 * r, 1.3 * r], [0, 1.25 * r]], 10, "clay"), x, y, 0);
  return [
    ...[-0.38, 0.38].flatMap((x) => [block(0.05, 0.62, 0.05, "sal", x, 0, -0.14, 0.01), block(0.05, 0.62, 0.05, "sal", x, 0, 0.14, 0.01)]),
    block(0.84, 0.03, 0.34, "sal-light", 0, 0.24, 0, 0.008), block(0.84, 0.03, 0.34, "sal-light", 0, 0.52, 0, 0.008),
    ...[-0.25, 0, 0.25].map((x) => pot(x, 0.27, 0.09)),
    ...[-0.2, 0.05, 0.28].map((x) => pot(x, 0.55, 0.06)),
  ];
}

/** A slow river, where the potter digs her clay: water between muddy banks, with reeds (it blocks). */
export function river(): Part[] {
  return [
    block(1, 0.03, 1, "mud", 0, 0, 0, 0.005),
    block(1, 0.02, 0.7, "water", 0, 0.02, 0, 0.004),
    ...[[-0.38, 0.4], [0.1, 0.42], [0.35, -0.41], [-0.2, -0.43]].map(([x, z]) => move(prism(3, 0.025, 0.22, "grass-dark", 0), x, 0, z)),
    block(0.12, 0.05, 0.08, "clay", 0.3, 0, 0.42, 0.02), // clay dug from the bank
  ];
}

/** A woven straw mat. */
export function mat(): Part[] {
  return [block(0.8, 0.02, 0.5, "straw", 0, 0, 0, 0.006), block(0.72, 0.024, 0.42, "thatch", 0, 0, 0, 0.006)];
}

/** Two clay bowls (pāti), fresh from the wheel: wide, shallow and hollow (the profile turns back in at the rim). */
export function clayBowl(): Part[] {
  const bowl = (r: number): Part[] => [
    lathe([[0, 0], [0.4 * r, 0], [0.8 * r, 0.25 * r], [r, 0.6 * r], [0.88 * r, 0.62 * r], [0.7 * r, 0.35 * r], [0, 0.25 * r]], 14, "clay"),
    move(prism(14, 0.78 * r, 0.02 * r, "clay-dark"), 0, 0.25 * r, 0), // the inside, in shadow
  ];
  return [...bowl(0.15).map((p) => move(p, -0.08, 0, 0.03)), ...bowl(0.12).map((p) => move(p, 0.12, 0, -0.08))];
}

/** A woven basket with a rim, full of grain. */
export function basket(): Part[] {
  return [
    lathe([[0.13, 0], [0.18, 0.06], [0.2, 0.18], [0.21, 0.2]], 10, "straw"),
    move(prism(10, 0.215, 0.03, "straw-dark"), 0, 0.18, 0),
    move(dome(0.18, 0.05, "rice", 10, 2), 0, 0.2, 0),
  ];
}

/** A clay oil lamp, burning. */
export function lamp(): Part[] {
  return [
    lathe([[0.04, 0], [0.08, 0.02], [0.09, 0.045], [0.07, 0.05]], 8, "clay"),
    move(prism(4, 0.025, 0.08, "flame", 0), 0.05, 0.04, 0),
    move(prism(4, 0.012, 0.05, "fire", 0), 0.05, 0.05, 0),
  ];
}

/** A length of the village's whitewashed mud wall, capped with clay. */
export function mudWall(): Part[] {
  return [block(1, 0.58, 0.28, "whitewash", 0, 0, 0, 0.02), block(1, 0.08, 0.34, "clay", 0, 0.58, 0, 0.02), block(1, 0.1, 0.3, "mud", 0, 0, 0, 0.015)];
}

/** The city gate: two brick towers, a timber lintel and a tiled roof over heavy wooden doors. */
export function cityGate(): Part[] {
  return [
    block(0.3, 1.3, 0.55, "brick", -0.36, 0, 0, 0.03), block(0.3, 1.3, 0.55, "brick", 0.36, 0, 0, 0.03),
    block(1.04, 0.2, 0.6, "sal", 0, 1.0, 0, 0.02),
    block(0.42, 0.95, 0.06, "sal", 0, 0, 0.0, 0.02),
    ...[-0.1, 0.1].map((x) => block(0.03, 0.85, 0.07, "timber", x, 0.05, 0.0, 0.005)),
    move(hipRoof(1.2, 0.75, 0.32, "terracotta"), 0, 1.2, 0),
    ...[-0.36, 0.36].map((x) => block(0.34, 0.06, 0.6, "whitewash", x, 0.4, 0, 0.015)),
  ];
}

