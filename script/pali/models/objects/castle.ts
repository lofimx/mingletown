// The witch's castle (pure): its front with three spires and a witch's hat
// over the door, the drawbridge; its rooms' walls, doors, stairs, ladder,
// zipline and slide; what's in the boot room, the silly toilet, the kitchen,
// the bedroom, the library and the potion room; the secret cave, the garden.
// And the things found there. Fronts towards +z.
import { around, beam, block, bounds, dome, hull, lathe, move, prism, scale, standing, turnX, turnY, turnZ, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { star } from "./gallia.ts";
import { plain, slab, through } from "./ground.ts";
import { key } from "./quebec.ts";

const TURN = Math.PI / 2;
const at = (parts: readonly Part[], x: number, y: number, z: number): Part[] => parts.map((p) => move(p, x, y, z));
const sized = (parts: readonly Part[], s: number): Part[] => parts.map((p) => scale(p, s, s, s));
/** Things made to lie flat (a star), standing up against a wall instead. */
const upright = (parts: readonly Part[], x: number, y: number, z: number): Part[] => parts.map((p) => move(turnX(p, TURN), x, y, z));
/** Flat on a wall, facing +z. */
const disc = (r: number, colour: Colour, x: number, y: number, z: number, n = 14): Part => move(turnX(prism(n, r, 0.02, colour), TURN), x, y, z);
const settled = (parts: Part[]): Part[] => (bounds(parts)[0][1] < 0 ? standing(parts) : parts);

const planks = (colour: Colour, line: Colour): Ground => ({ body: [slab(colour), ...[-0.25, 0, 0.25].map((z) => through(block(1, 0.002, 0.015, line, 0, 0, z, 0)))], scatter: [] });

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/castle-floor": () => plain("lilac-dark", ...[[-0.25, 0.22], [0.22, -0.2]].map(([x, z]) => block(0.16, 0.014, 0.12, "lilac", x, -0.008, z, 0.006))),
  "ground/castle-tiles": () => ({ body: [slab("mint"), ...[-0.25, 0.25].flatMap((x) => [-0.25, 0.25].map((z) => block(0.42, 0.006, 0.42, x * z > 0 ? "white" : "pale-blue", x, -0.001, z, 0)))], scatter: [] }),
  "ground/castle-boards": () => planks("pine-wood", "wood-slat"),
  "ground/table-top": () => planks("sal-light", "sal"),
  "ground/ledge": () => plain("cave-light", block(0.14, 0.014, 0.1, "crag", 0.2, -0.008, 0.18, 0.006)),
};

/** A witch's hat of radius +r+: a wide brim, a bent point, a band and a buckle. */
export const witchHat = (r: number, cloth: Colour, band: Colour, buckle: Colour = "horn-gold"): Part[] => [
  prism(14, r, r * 0.09, cloth, r * 0.94), move(prism(12, r * 0.56, r * 0.75, cloth, r * 0.3), 0, r * 0.08, 0), move(prism(12, r * 0.58, r * 0.2, band, r * 0.52), 0, r * 0.09, 0),
  move(turnZ(prism(10, r * 0.3, r * 0.6, cloth, r * 0.03), -0.45), 0, r * 0.8, 0), block(r * 0.26, r * 0.2, r * 0.06, buckle, 0, r * 0.1, r * 0.55, r * 0.02),
];

/** A tower with a spire and its flag: something on a cloth. */
function tower(x: number, z: number, r: number, h: number, wall: Colour, roof: Colour, cloth: Colour, picture: Part[]): Part[] {
  const top = h + r * 3;
  return [
    move(prism(12, r, h, wall, r * 0.92), x, 0, z), move(prism(12, r * 1.08, 0.14, "lilac-dark"), x, h - 0.1, z), move(prism(12, r * 1.25, r * 3, roof, 0), x, h, z),
    ...[0.45, 0.72].flatMap((f) => [block(0.26, 0.4, 0.05, "window-warm", x, h * f, z + r * 0.93, 0.03), block(0.34, 0.06, 0.09, "lilac-dark", x, h * f - 0.06, z + r * 0.93, 0.01)]),
    move(prism(5, 0.03, 0.95, "timber"), x, top - 0.12, z), ...at(sized([block(0.72, 0.48, 0.03, cloth, 0.38, 0, 0, 0.008), ...at(picture, 0.38, 0, 0.02)], 1.7), x, top + 0.1, z), // big, to be seen from the road
  ];
}
/** A crescent moon on a cloth. */
const moon = (r: number, colour: Colour, x: number, y: number): Part[] => Array.from({ length: 7 }, (_, i) => { const a = -1.2 + i * 0.4; return block(r * (0.8 - Math.abs(i - 3) * 0.17), r * 0.5, 0.012, colour, x - Math.cos(a) * r, y + Math.sin(a) * r, 0, 0.003); });

/** The castle's front, nine cells wide and four deep: the door at the front of the middle. */
export function castle(): Part[] {
  const wall: Colour = "lilac", dark: Colour = "lilac-dark", front = 2.42;
  const crenels = (x0: number, x1: number, y: number, z: number): Part[] => Array.from({ length: Math.round((x1 - x0) / 0.5) + 1 }, (_, i) => block(0.3, 0.26, 0.3, dark, x0 + i * 0.5, y, z, 0.03));
  const diamonds = [-3, -2.4, 2.4, 3].map((x) => move(turnX(turnY(prism(4, 0.18, 0.03, "ruby"), 0), TURN), x, 1.35, 1.98));
  return [
    block(8, 2.5, 3, wall, 0, 0, 0.4, 0.04), ...crenels(-3.5, 3.5, 2.5, 1.75),
    block(3.1, 3.1, 0.9, wall, 0, 0, 1.55, 0.04), ...crenels(-1.25, 1.25, 3.1, 1.85), // the gatehouse
    ...[-1.2, 1.2].map((x) => move(prism(10, 0.36, 2.2, dark, 0.32), x, 0, front - 0.4)), ...[-1.2, 1.2].map((x) => move(prism(10, 0.44, 0.7, "aubergine", 0), x, 2.2, front - 0.4)),
    block(1.24, 1.5, 0.08, "sal", 0, 0, 2.02, 0.05), move(scale(disc(0.62, "sal", 0, 0, 0, 18), 1, 0.8, 1), 0, 1.5, 2.0), ...[-0.32, 0, 0.32].map((x) => block(0.03, 1.55, 0.03, "bark", x, 0, 2.07, 0)), move(turnX(prism(10, 0.07, 0.03, "horn-gold"), TURN), 0.42, 0.8, 2.08),
    ...[-1, 1].flatMap((s) => [move(turnX(prism(10, 0.1, 0.05, "horn-gold"), TURN), s * 0.8, 1.6, 2.03), beam([s * 0.8, 1.6, 2.08], [s * 0.6, 0.9, 2.55], 0.035, "straw-dark")]), // rings and ropes
    ...at(sized(witchHat(0.62, "carrot-top", "aubergine", "ruby"), 1).map((p) => turnX(p, 0.18)), 0, 2.15, 2.12), // the big hat on the wall
    ...diamonds, ...[-2.7, 2.7].flatMap((x) => [block(0.5, 0.7, 0.06, "window-warm", x, 0.5, 1.92, 0.04), block(0.6, 0.08, 0.14, dark, x, 0.42, 1.95, 0.02)]),
    ...tower(-3.6, 1, 0.8, 3.5, wall, "aubergine", "flag-yellow", [...moon(0.12, "white", -0.18, 0.24), ...at(sized(witchHat(0.15, "aubergine", "lilac"), 1), 0.14, 0.12, 0).map((p) => move(scale(p, 1, 1, 0.12), 0, 0, 0.01))]),
    ...tower(0, -0.4, 1, 4.6, "blossom", "roof-plum", "aubergine", [disc(0.19, "flame", 0, 0.24, 0), ...[[-0.06, 0.3], [0.07, 0.24], [-0.02, 0.15]].map(([x, y]) => disc(0.035, "ochre", x, y, 0.012, 8))]),
    ...tower(3.6, 1, 0.8, 3.5, wall, "aubergine", "mid-blue", [block(0.36, 0.1, 0.015, "flag-green", -0.02, 0.18, 0, 0.004), block(0.14, 0.09, 0.015, "flag-green", -0.2, 0.22, 0, 0.004), hull([[0.14, 0.18, 0], [0.14, 0.28, 0], [0.32, 0.3, 0], [0.14, 0.2, 0.014]], "flag-green"), ...[-0.1, 0.06].map((x) => block(0.05, 0.07, 0.015, "flag-green", x, 0.12, 0, 0.003))]),
  ];
}

/** The drawbridge, lying down from its hinge at the back of its cell over two cells of moat. The world stands it up while it's raised. */
export const drawbridge = (): Part[] => [
  ...[-0.36, -0.12, 0.12, 0.36].map((x) => block(0.225, 0.07, 1.98, "sal-light", x, 0, 0.5, 0.012)), ...[-0.3, 0.5, 1.3].map((z) => block(0.98, 0.03, 0.12, "steel-dark", 0, 0.065, z, 0.006)),
  ...[-1, 1].map((s) => move(turnX(prism(8, 0.06, 0.03, "horn-gold"), 0), s * 0.4, 0.08, 1.4)),
];
/** A lever in the ground, with its pulley and rope. */
export const lever = (): Part[] => [block(0.44, 0.16, 0.34, "stone", 0, 0, 0, 0.04), beam([0, 0.14, 0], [0.2, 0.72, 0], 0.055, "steel-dark"), move(dome(0.09, 0.09, "ruby", 10, 3), 0.21, 0.68, 0), move(prism(10, 0.05, 0.02, "ruby"), 0.21, 0.68, 0), ...[move(turnZ(prism(12, 0.12, 0.06, "sal"), TURN), -0.12, 0.26, 0), beam([-0.15, 0.36, 0], [-0.3, 0.02, 0.1], 0.03, "straw-dark")]];

// The rooms.

/** One cell of a room's wall, seen from +z: purple stone, a skirting, a rail. */
export const wall = (): Part[] => [block(1, 2.2, 0.3, "lilac", 0, 0, 0.3, 0), block(1, 0.14, 0.36, "aubergine", 0, 0, 0.32, 0), block(1, 0.1, 0.4, "lilac-dark", 0, 2.2, 0.3, 0),
  ...[[-0.24, 0.5, 0.36], [0.2, 0.9, 0.3], [-0.1, 1.4, 0.4], [0.25, 1.8, 0.28]].map(([x, y, w]) => block(w, 0.16, 0.03, "lilac-dark", x, y, 0.45, 0.012))];
/** A round-topped door standing open in the wall. */
export const door = (): Part[] => [...[-1, 1].map((s) => block(0.13, 1.45, 0.34, "aubergine", s * 0.435, 0, 0.3, 0.02)), block(1, 0.16, 0.36, "aubergine", 0, 1.42, 0.3, 0.02), block(1, 0.72, 0.3, "lilac", 0, 1.56, 0.3, 0), block(1, 0.1, 0.4, "lilac-dark", 0, 2.2, 0.3, 0),
  block(0.72, 1.4, 0.02, "shadow-1", 0, 0, 0.16, 0), ...upright(star(0.13, "horn-gold"), 0, 1.72, 0.46)];
export const doormat = (): Part[] => [block(0.8, 0.03, 0.55, "straw-dark", 0, 0, 0, 0.01), block(0.66, 0.034, 0.42, "aubergine", 0, 0, 0, 0.01), ...at(star(0.17, "horn-gold").map((p) => scale(p, 1, 0.3, 1)), 0, 0.034, 0)];
/** Steps winding round a post, up out of sight. */
export const spiral = (): Part[] => [prism(8, 0.07, 2.3, "aubergine"), ...Array.from({ length: 12 }, (_, i) => move(turnY(block(0.42, 0.06, 0.2, i % 2 ? "lilac" : "blossom", 0.24, 0, 0, 0.015), i * 0.6), 0, 0.05 + i * 0.18, 0)), move(dome(0.1, 0.1, "horn-gold", 8, 3), 0, 2.3, 0)];
/** A post with a rope going off up high, a handle, and a little step. */
export const zipline = (): Part[] => [block(0.7, 0.14, 0.6, "sal", 0, 0, 0, 0.03), prism(8, 0.06, 1.75, "sal-light"), beam([0, 1.68, 0], [0.48, 1.8, -0.35], 0.03, "straw"), beam([0, 1.68, 0], [-0.48, 1.55, 0.35], 0.03, "straw"), move(turnZ(prism(10, 0.09, 0.05, "horn-gold"), TURN), -0.2, 1.62, 0.17), ...[-0.1, 0.1].map((x) => beam([-0.22, 1.58, 0.17], [-0.22 + x, 1.25, 0.17], 0.02, "straw-dark")), block(0.32, 0.05, 0.05, "ruby", -0.22, 1.22, 0.17, 0.015)];
/** The top of the slide, going down through the floor, and its lever. */
export const slide = (): Part[] => [...[-1, 1].map((s) => hull([[s * 0.3, 0.75, -0.45], [s * 0.36, 0.75, -0.45], [s * 0.3, 0.5, -0.45], [s * 0.36, 0.5, -0.45], [s * 0.3, 0.12, 0.45], [s * 0.36, 0.12, 0.45], [s * 0.3, 0, 0.45], [s * 0.36, 0, 0.45]], "carrot-top")), hull([[-0.3, 0.6, -0.45], [0.3, 0.6, -0.45], [-0.3, 0.52, -0.45], [0.3, 0.52, -0.45], [-0.3, 0.06, 0.45], [0.3, 0.06, 0.45], [-0.3, 0, 0.45], [0.3, 0, 0.45]], "flag-yellow"),
  ...[-0.26, 0.26].map((x) => beam([x, 0, -0.42], [x, 0.56, -0.42], 0.06, "aubergine")), block(0.62, 0.02, 0.1, "shadow-1", 0, 0, 0.44, 0), beam([0.42, 0.01, 0.1], [0.42, 0.55, 0.02], 0.04, "steel-dark"), move(dome(0.06, 0.07, "ruby", 8, 3), 0.42, 0.53, 0.02)];
export const cushion = (): Part[] => [lathe([[0.3, 0], [0.44, 0.08], [0.42, 0.16], [0.2, 0.22], [0, 0.225]], 14, "carrot-top"), move(dome(0.04, 0.03, "horn-gold", 8, 2), 0, 0.215, 0)];

// The boot room.

/** Stone that sounds hollow, with a faint star on it. */
export const hollow = (): Part[] => [...wall(), ...upright(star(0.24, "horn-gold"), 0, 1.1, 0.46), ...[[-0.3, 0.8], [0.32, 1.3], [0.22, 0.7]].map(([x, y]) => block(0.04, 0.04, 0.02, "wisp-pale", x, y, 0.47, 0.004))];
export const pole = (): Part[] => [prism(16, 0.44, 0.008, "aubergine"), prism(16, 0.38, 0.012, "shadow-1"), prism(10, 0.055, 2.3, "horn-gold")];
export const sewingTable = (): Part[] => [block(0.96, 0.06, 0.8, "sal-light", 0, 0.48, 0, 0.015), ...[-0.4, 0.4].flatMap((x) => [-0.32, 0.32].map((z) => block(0.08, 0.48, 0.08, "sal", x, 0, z, 0.01))),
  block(0.44, 0.05, 0.2, "timber", -0.12, 0.54, -0.1, 0.01), block(0.08, 0.24, 0.12, "timber", 0.06, 0.58, -0.1, 0.02), block(0.36, 0.08, 0.1, "timber", -0.08, 0.76, -0.1, 0.02), beam([-0.24, 0.78, -0.1], [-0.24, 0.6, -0.1], 0.02, "steel"), move(turnZ(prism(12, 0.09, 0.03, "horn-gold"), TURN), 0.15, 0.72, -0.1),
  block(0.5, 0.015, 0.3, "blossom", -0.15, 0.54, 0.2, 0.004), ...[[0.3, 0.2, "ruby"], [0.38, 0.05, "wisp-blue"], [0.22, 0.32, "carrot-top"]].map(([x, z, c]) => move(prism(8, 0.035, 0.08, c as Colour), x as number, 0.54, z as number))];
const JARS: readonly (readonly [Colour, Colour])[] = [["mane-pink", "white"], ["carrot-top", "sal"], ["ruby", "white"], ["wisp-blue", "sal"], ["flame", "white"], ["mud", "sal"], ["moss", "white"], ["lilac", "sal"]];
const jar = (x: number, y: number, z: number, i: number): Part[] => { const [inside, lid] = JARS[i % JARS.length]; return [move(prism(9, 0.09, 0.17, inside, 0.08), x, y, z), move(prism(9, 0.07, 0.035, lid), x, y + 0.17, z)]; };
const shelves = (w: number, h: number, ys: readonly number[], wood: Colour = "sal"): Part[] => [block(w, h, 0.08, wood, 0, 0, -0.4, 0.01), ...[-1, 1].map((s) => block(0.08, h, 0.6, wood, s * (w / 2 - 0.04), 0, -0.12, 0.01)), ...ys.map((y) => block(w - 0.1, 0.05, 0.56, "sal-light", 0, y, -0.12, 0.01))];
/** Three cells of shelves: jars of glitter, slime and paint; bat wings, moss, shells and moon rocks; hats; and flowers along the top. */
export const bootShelf = (): Part[] => [...shelves(2.96, 1.95, [0.1, 0.55, 1, 1.45, 1.92]), ...Array.from({ length: 10 }, (_, i) => jar(-1.25 + i * 0.28, 0.6, -0.05, i)).flat(),
  ...[-1.2, -0.8].flatMap((x) => [-1, 1].map((s) => move(hull([[0, 0, 0], [0, 0.18, 0], [s * 0.18, 0.24, 0], [s * 0.16, 0.06, 0], [0, 0.1, 0.02]], "shadow-1"), x, 1.05, 0))), ...[-0.4, -0.15].map((x) => move(dome(0.11, 0.09, "moss", 9, 3), x, 1.05, 0)), ...[0.12, 0.36].map((x) => move(turnX(dome(0.1, 0.06, "blossom", 7, 2), -0.6), x, 1.09, 0)), ...[0.66, 0.92, 1.2].map((x, i) => move(dome(0.1, 0.13, i % 2 ? "rock" : "wisp-pale", 7, 3), x, 1.05, 0)),
  ...[-1.1, -0.55, 0, 0.55, 1.1].flatMap((x, i) => at(witchHat(0.2, (["aubergine", "carrot-top", "timber", "ruby", "roof-blue"] as const)[i], "horn-gold"), x, 1.5, -0.05)),
  ...[-1.1, -0.75, -0.4, 0.75, 1.1].flatMap((x, i) => bunch(["mane-pink", "flame", "lilac", "ruby", "white"][i] as Colour, i > 2).map((p) => move(p, x, 1.97, -0.1))),
  ...[-1.1, -0.6, -0.1, 0.4, 0.9].map((x, i) => block(0.3, 0.22, 0.26, (["straw", "sal-light"] as const)[i % 2], x, 0.15, -0.02, 0.03))];
const bunch = (petals: Colour, dry = false): Part[] => around(5, 0.05, (i) => turnX(prism(4, 0.01, 0.2 + (i % 2) * 0.05, dry ? "straw-dark" : "leaf"), 0.25)).concat(around(5, 0.11, (i) => move(dome(0.05, 0.05, petals, 7, 2), 0, 0.18 + (i % 2) * 0.05, 0)));
/** A tall ladder on wheels, leaning on the shelves behind it. */
export const rollingLadder = (): Part[] => [...[-0.24, 0.24].map((x) => beam([x, 0.06, 0.2], [x, 2.15, -0.42], 0.07, "bark")), ...Array.from({ length: 8 }, (_, i) => { const y = 0.25 + i * 0.25; return beam([-0.24, y, 0.2 - (y / 2.15) * 0.62], [0.24, y, 0.2 - (y / 2.15) * 0.62], 0.05, "sal-light"); }), ...[-0.24, 0.24].map((x) => move(turnZ(prism(10, 0.07, 0.05, "steel-dark"), TURN), x + 0.025, 0.07, 0.22))];
export const hatPile = (): Part[] => [...at(witchHat(0.4, "aubergine", "carrot-top"), 0, 0, 0).slice(0, 3), ...at(witchHat(0.36, "ruby", "timber"), 0.04, 0.3, 0).slice(0, 3), ...at(witchHat(0.32, "carrot-top", "aubergine"), -0.03, 0.56, 0.02)];
export const fabric = (): Part[] => [...[[-0.2, 0, -0.1], [0.2, 0, -0.1], [0, 0.24, -0.1]].map(([x, y, z]) => move(turnX(prism(12, 0.15, 0.8, "white"), TURN), x, y + 0.15, z - 0.3)), ...[[-0.2, 0.15], [0.2, 0.15], [0, 0.39]].map(([x, y]) => disc(0.05, "straw-dark", x, y, 0.4, 8)), block(0.5, 0.012, 0.3, "white", 0.1, 0, 0.32, 0)];

// The silly toilet.

export const toilet = (): Part[] => [block(0.34, 0.3, 0.4, "white", 0, 0, 0, 0.05), lathe([[0.18, 0.26], [0.26, 0.34], [0.26, 0.4], [0.19, 0.4]], 14, "white"), move(prism(14, 0.17, 0.02, "wisp-blue"), 0, 0.39, 0), move(turnX(prism(14, 0.25, 0.05, "mane-pink"), -1.35), 0, 0.42, -0.2), block(0.5, 0.42, 0.18, "white", 0, 0.42, -0.38, 0.04), ...[-0.09, 0.09].map((x) => block(0.06, 0.09, 0.02, "eye", x, 0.64, -0.29, 0.01)), move(scale(disc(0.1, "ruby", 0, 0, 0), 1, 0.5, 1), 0, 0.55, -0.3), ...at(witchHat(0.2, "aubergine", "carrot-top"), 0, 0.84, -0.38)];
export const paperLever = (): Part[] => [prism(8, 0.12, 0.1, "white"), prism(8, 0.035, 0.8, "horn-gold"), beam([0, 0.76, 0], [0.24, 0.94, 0], 0.04, "horn-gold"), move(dome(0.07, 0.08, "carrot", 8, 3), 0.25, 0.91, 0)];
/** Six coloured rolls hanging from the ceiling, unrolling. */
export const paper = (): Part[] => (["mane-pink", "flame", "wisp-blue", "carrot-top", "lilac", "carrot"] as const).flatMap((c, i) => { const x = -0.4 + i * 0.16, long = 0.9 + (i % 3) * 0.25; return [move(turnZ(prism(10, 0.08, 0.12, c), TURN), x + 0.06, 1.9, 0), block(0.12, long, 0.012, c, x, 1.9 - long, 0.07, 0)]; });
export const bath = (): Part[] => [lathe([[0.3, 0.08], [0.46, 0.2], [0.48, 0.42], [0.44, 0.42]], 16, "white"), move(prism(16, 0.41, 0.02, "gold"), 0, 0.41, 0), ...around(4, 0.28, () => move(dome(0.06, 0.09, "horn-gold", 7, 2), 0, 0, 0)), ...Array.from({ length: 16 }, (_, i) => move(turnX(turnY(prism(9, 0.06, 0.018, i % 3 ? "gold" : "horn-gold"), i), (i % 4) * 0.25 - 0.3), Math.cos(i * 2.4) * (0.08 + (i % 5) * 0.06), 0.43 + (i % 3) * 0.02, Math.sin(i * 2.4) * (0.08 + (i % 5) * 0.06)))];
export const shower = (): Part[] => [prism(12, 0.4, 0.05, "pale-blue"), move(prism(8, 0.035, 1.7, "horn-gold"), 0.3, 0, 0), beam([0.3, 1.68, 0], [-0.1, 1.68, 0], 0.05, "horn-gold"), move(prism(12, 0.17, 0.09, "horn-gold", 0.06), -0.1, 1.56, 0), move(turnZ(prism(8, 0.06, 0.03, "ruby"), TURN), 0.28, 0.9, 0.05)];
const ball = (r: number, c: Colour): Part => lathe([[0, 0], [r * 0.75, r * 0.34], [r, r], [r * 0.75, r * 1.66], [0, r * 2]], 9, c);
export const bubbles = (): Part[] => Array.from({ length: 13 }, (_, i) => move(ball(0.05 + (i % 4) * 0.025, (["wisp-pale", "white", "pale-blue", "blossom"] as const)[i % 4]), Math.sin(i * 2.4) * 0.34, 0.1 + i * 0.12, Math.cos(i * 2.4) * 0.34));

// The kitchen.

export const trampoline = (): Part[] => [...around(6, 0.38, () => prism(5, 0.03, 0.24, "steel-dark")), move(prism(18, 0.47, 0.06, "ruby"), 0, 0.22, 0), move(prism(18, 0.38, 0.065, "timber"), 0, 0.225, 0), ...at(star(0.24, "flame").map((p) => scale(p, 1, 0.2, 1)), 0, 0.29, 0)];
/** The legs and apron of a table five cells by four; its top is ground, laid over it (Chateau::TABLE), so the floor under it is its own. */
export const highTable = (): Part[] => [block(5, 0.03, 4, "pine-wood", 0, 0, 0.5, 0), ...Array.from({ length: 16 }, (_, i) => block(5, 0.032, 0.015, "wood-slat", 0, 0, -1.375 + i * 0.25, 0)), ...[-2.3, 2.3].flatMap((x) => [-1.3, 2.3].map((z) => block(0.24, 1.4, 0.24, "sal", x, 0, z, 0.03))), ...[-1.42, 2.42].map((z) => block(4.9, 0.24, 0.1, "sal", 0, 1.18, z, 0.01)), ...[-2.42, 2.42].map((x) => block(0.1, 0.24, 3.8, "sal", x, 1.18, 0.5, 0.01))];
export const springboard = (): Part[] => [block(0.9, 0.06, 0.36, "carrot-top", -0.2, 0.08, 0, 0.015), block(0.2, 0.08, 0.36, "sal", 0.2, 0, 0, 0.01), hull([[-0.6, 0.145, 0], [-0.4, 0.145, 0.12], [-0.4, 0.145, -0.12], [-0.45, 0.16, 0]], "white")];
export const teapot = (): Part[] => [lathe([[0.16, 0], [0.27, 0.1], [0.28, 0.22], [0.18, 0.36], [0.1, 0.4]], 14, "wisp-blue"), ...around(7, 0.28, () => block(0.05, 0.07, 0.02, "horn-gold", 0, 0.15, -0.01, 0.006)), move(prism(12, 0.12, 0.05, "horn-gold", 0.05), 0, 0.4, 0), move(dome(0.04, 0.06, "ruby", 7, 2), 0, 0.45, 0), beam([0.22, 0.14, 0], [0.42, 0.36, 0], 0.06, "horn-gold"), beam([-0.25, 0.28, 0], [-0.4, 0.22, 0], 0.035, "horn-gold"), beam([-0.4, 0.24, 0], [-0.26, 0.1, 0], 0.035, "horn-gold")];
/** Out of the teapot, in a curl of smoke. */
export const genie = (): Part[] => [...[[0.1, 0.05, 0.1], [0.14, 0.16, 0.05], [0.18, 0.3, -0.03]].map(([r, y, x]) => move(dome(r, 0.16, "wisp-blue", 9, 3), x, y, 0)), move(lathe([[0.13, 0], [0.2, 0.14], [0.22, 0.28], [0.1, 0.34]], 11, "dusk-blue"), 0, 0.42, 0), block(0.3, 0.05, 0.24, "horn-gold", 0, 0.46, 0, 0.015), ...[-1, 1].map((s) => beam([s * 0.2, 0.7, 0], [s * 0.05, 0.6, 0.2], 0.075, "dusk-blue")),
  move(lathe([[0.08, 0], [0.14, 0.07], [0.13, 0.17], [0, 0.23]], 11, "dusk-blue"), 0, 0.76, 0), ...[-0.05, 0.05].map((x) => block(0.03, 0.035, 0.012, "eye", x, 0.86, 0.13, 0.004)), block(0.09, 0.02, 0.012, "white", 0, 0.81, 0.13, 0.004), move(prism(10, 0.13, 0.08, "ruby", 0.1), 0, 0.93, 0), move(dome(0.05, 0.08, "horn-gold", 7, 2), 0, 1, 0)];
export const oven = (): Part[] => [block(0.92, 0.72, 0.72, "aubergine", 0, 0, 0, 0.04), block(0.54, 0.36, 0.04, "timber", 0, 0.14, 0.36, 0.04), block(0.4, 0.22, 0.045, "ember", 0, 0.2, 0.365, 0.03), move(prism(8, 0.09, 0.9, "timber"), 0.26, 0.7, -0.18), ...at([lathe([[0.14, 0], [0.18, 0.08], [0.16, 0.18]], 11, "steel-dark"), move(prism(11, 0.14, 0.02, "carrot-top"), 0, 0.17, 0)], -0.18, 0.72, 0.05)];
export const placard = (): Part[] => [block(0.92, 1.5, 0.5, "carrot-top", 0, 0, -0.18, 0.03), ...[-0.22, 0.22].flatMap((x) => [block(0.4, 0.66, 0.03, "mint", x, 0.76, 0.07, 0.015), block(0.4, 0.56, 0.03, "mint", x, 0.12, 0.07, 0.015), move(dome(0.03, 0.03, "horn-gold", 7, 2), x * 0.25, 1, 0.09)]), ...at(witchHat(0.22, "aubergine", "ruby"), 0, 1.5, -0.15)];

// The bedroom.

const bed = (head: Colour, cover: Colour, signs: (x: number) => Part[]): Part[] => [...[-0.38, 0.38].flatMap((x) => [-0.42, 0.42].map((z) => move(prism(6, 0.045, 0.14, "aubergine"), x, 0, z))), block(0.86, 0.12, 0.96, "aubergine", 0, 0.08, 0, 0.02), block(0.8, 0.1, 0.92, "white", 0, 0.16, 0, 0.04), block(0.83, 0.07, 0.6, cover, 0, 0.21, 0.18, 0.03), block(0.44, 0.09, 0.2, "white", 0, 0.24, -0.32, 0.04), block(0.94, 0.8, 0.07, head, 0, 0, -0.47, 0.03), ...[-0.26, 0, 0.26].flatMap(signs)];
export const bedStars = (): Part[] => bed("roof-blue", "dusk-blue", (x) => upright(star(0.12, "flame"), x, 0.6 + (x === 0 ? 0.04 : 0), -0.43));
export const bedMoons = (): Part[] => bed("aubergine", "blossom", (x) => at(moon(0.1, "white", 0.03, 0), x, 0.6 + (x === 0 ? 0.04 : 0), -0.43));
export const stuffie = (): Part[] => [move(lathe([[0.14, 0], [0.2, 0.1], [0.16, 0.24], [0.08, 0.3]], 11, "bunny-white"), 0, 0, 0), ...[-1, 1].flatMap((s) => [move(dome(0.07, 0.09, "bunny-white", 8, 2), s * 0.14, 0, 0.14), move(turnZ(block(0.06, 0.17, 0.07, "bunny-white", 0, -0.15, 0, 0.02), s * 0.5), s * 0.15, 0.24, 0.02), move(turnZ(block(0.06, 0.24, 0.035, "bunny-white", 0, 0, 0, 0.015), s * -0.5), s * 0.14, 0.46, 0)]), move(lathe([[0.08, 0], [0.16, 0.08], [0.14, 0.2], [0, 0.26]], 11, "bunny-white"), 0, 0.28, 0), ...[-0.06, 0.06].map((x) => block(0.028, 0.035, 0.014, "eye", x, 0.41, 0.145, 0.005)), block(0.035, 0.025, 0.02, "ear-pink", 0, 0.36, 0.155, 0.006), ...at(witchHat(0.18, "aubergine", "carrot-top"), 0, 0.51, 0)];
export const chest = (): Part[] => [block(0.8, 0.34, 0.5, "sal", 0, 0, 0, 0.02), move(turnZ(prism(12, 0.25, 0.8, "sal-light"), TURN), 0.4, 0.34, 0), ...[-0.28, 0.28].flatMap((x) => [block(0.07, 0.345, 0.515, "horn-gold", x, 0, 0, 0.01), move(turnZ(prism(12, 0.258, 0.07, "horn-gold"), TURN), x + 0.035, 0.34, 0)]), block(0.13, 0.15, 0.04, "horn-gold", 0, 0.27, 0.25, 0.015), block(0.035, 0.06, 0.02, "timber", 0, 0.31, 0.27, 0.004)];

// The library.

const books = (rows: readonly Colour[]): Part[] => rows.flatMap((c, third) => [0.15, 0.6, 1.05, 1.5].flatMap((y, row) => Array.from({ length: 7 }, (_, i) => block(0.105, 0.28 + ((i * 7 + row * 3 + third) % 4) * 0.025, 0.3, c, -1.36 + third * 0.94 + i * 0.125, y, -0.1, 0.012))));
const bookcase = (...rows: Colour[]): Part[] => [...shelves(2.98, 2, [0.1, 0.55, 1, 1.45, 1.92], "bark"), ...books(rows)];
export const bookcaseCool = (): Part[] => bookcase("lilac-dark", "deep-blue", "carrot-top");
export const bookcaseWarm = (): Part[] => bookcase("flag-yellow", "flag-red", "mane-pink");
export const armchair = (): Part[] => [block(0.8, 0.26, 0.72, "cloth-maroon", 0, 0.08, 0, 0.06), block(0.8, 0.78, 0.2, "cloth-maroon", 0, 0.1, -0.3, 0.07), ...[-0.35, 0.35].map((x) => block(0.17, 0.42, 0.7, "cloth-maroon", x, 0.1, 0, 0.06)), block(0.5, 0.1, 0.5, "ruby", 0, 0.32, 0.06, 0.04), ...[-0.32, 0.32].flatMap((x) => [-0.28, 0.28].map((z) => move(prism(6, 0.04, 0.1, "sal"), x, 0, z))), ...at(openPages("lilac"), 0, 0.42, 0.1)];
const openPages = (cover: Colour): Part[] => [-1, 1].flatMap((s) => [turnZ(block(0.17, 0.015, 0.24, cover, s * 0.085, 0, 0, 0.003), s * 0.18), turnZ(block(0.15, 0.03, 0.21, "cream", s * 0.08, 0.014, 0, 0.005), s * 0.18)]);
/** A big book open on a stand, to read as a sign. */
export const openBook = (): Part[] => [prism(9, 0.2, 0.05, "aubergine"), prism(7, 0.045, 0.62, "aubergine"), block(0.5, 0.04, 0.34, "aubergine", 0, 0.58, 0, 0.01), ...at(sized(openPages("ruby"), 1.5).map((p) => turnX(p, 0.35)), 0, 0.72, 0)];

// The potion room.

export const cauldron = (): Part[] => settled([...around(6, 0.26, (i) => turnX(prism(5, 0.06, 0.3 + (i % 2) * 0.12, i % 2 ? "flame" : "ember", 0), 0.2)), ...around(3, 0.4, () => prism(5, 0.05, 0.26, "timber")), move(lathe([[0.2, 0], [0.42, 0.14], [0.47, 0.36], [0.4, 0.52], [0.44, 0.58]], 16, "bark"), 0, 0.2, 0), move(prism(16, 0.41, 0.02, "carrot-top"), 0, 0.775, 0), ...[[0.1, 0.1, 0.07], [-0.14, 0.05, 0.09], [0.02, -0.16, 0.06]].map(([x, z, r]) => move(dome(r, r, "dragon-green", 8, 3), x, 0.785, z)), ...[-1, 1].map((s) => move(turnZ(prism(10, 0.08, 0.03, "steel-dark"), TURN), s * 0.48 + 0.015, 0.6, 0))]);
export const mortar = (): Part[] => [block(0.92, 0.07, 0.7, "sal-light", 0, 0.44, 0, 0.015), ...[-0.38, 0.38].flatMap((x) => [-0.27, 0.27].map((z) => block(0.08, 0.44, 0.08, "sal", x, 0, z, 0.01))), move(lathe([[0.12, 0], [0.13, 0.05], [0.2, 0.2], [0.17, 0.2], [0.13, 0.12]], 14, "deep-blue"), 0, 0.51, 0), beam([0.02, 0.6, 0], [0.2, 0.86, 0.05], 0.055, "deep-blue"), move(dome(0.08, 0.05, "carrot-top", 8, 2), -0.32, 0.51, 0.1), move(dome(0.07, 0.05, "lilac", 8, 2), 0.33, 0.51, -0.14)];
export const herbRope = (): Part[] => [...[-0.48, 0.48].map((x) => block(0.05, 0.1, 0.1, "sal", x, 1.72, -0.44, 0.01)), beam([-0.48, 1.76, -0.38], [0, 1.68, -0.36], 0.025, "straw-dark"), beam([0, 1.68, -0.36], [0.48, 1.76, -0.38], 0.025, "straw-dark"), ...([["flame", -0.33], ["lilac", -0.02], ["ruby", 0.3]] as const).flatMap(([c, x]) => [move(turnX(prism(6, 0.03, 0.2, "leaf", 0.05), Math.PI), x, 1.7, -0.36), ...[0, 1, 2, 3].map((i) => move(dome(0.05, 0.06, c, 7, 2), x + (i % 2 ? 0.05 : -0.05), 1.42 - Math.floor(i / 2) * 0.08, -0.34 + (i % 2) * 0.03))])];
const lanternBud = (r: number): Part[] => [lathe([[0, 0], [r * 0.6, r * 0.5], [r, r * 1.1], [r * 0.7, r * 1.9], [0, r * 2.2]], 6, "carrot"), move(prism(4, r * 0.08, r * 0.5, "leaf"), 0, r * 2.1, 0)];
export const lanternPlant = (): Part[] => [prism(10, 0.2, 0.26, "terracotta", 0.27), move(prism(10, 0.24, 0.02, "earth"), 0, 0.25, 0), ...[[-0.14, 0.5, 0.05], [0.16, 0.62, 0], [0, 0.8, -0.08], [-0.06, 0.42, 0.18], [0.12, 0.4, 0.16]].flatMap(([x, y, z]) => [beam([0, 0.24, 0], [x, y + 0.2, z], 0.02, "leaf"), ...at(lanternBud(0.075), x, y, z)]), ...[0.4, 0.55, 0.7].map((y, i) => move(turnY(block(0.16, 0.014, 0.08, "leaf-light", 0.09, 0, 0, 0.004), i * 2), 0, y, 0))];

// The secret cave.

const gem = (r: number, colour: Colour): Part => hull([[0, 0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * 1.047) * r, r * 1.1, Math.sin(i * 1.047) * r] as const), ...[0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * 1.047 + 0.5) * r * 0.6, r * 1.55, Math.sin(i * 1.047 + 0.5) * r * 0.6] as const)], colour);
export const gemStalagmite = (): Part[] => [prism(7, 0.3, 1.1, "cave-light", 0.02), move(prism(6, 0.18, 0.55, "crag-dark", 0.01), 0.26, 0, 0.12), ...([["ruby", 0.3, 0.2], ["wisp-blue", 1.6, 0.42], ["lilac", 0.9, 0.6], ["flame", 5.6, 0.3]] as const).map(([c, a, y]) => move(turnX(gem(0.06, c), 0.9), Math.sin(a) * 0.25 * (1 - y), y, Math.cos(a) * 0.27 * (1 - y)))];
const pedestal = (h: number, top: Part[]): Part[] => [prism(12, 0.36, 0.1, "aubergine", 0.32), move(prism(10, 0.24, h - 0.2, "lilac-dark", 0.21), 0, 0.1, 0), move(prism(12, 0.28, 0.1, "aubergine", 0.33), 0, h - 0.1, 0), ...at(top, 0, h, 0)];
export const pedestalDiamond = (): Part[] => pedestal(0.8, [gem(0.2, "wisp-blue")]);
export const pedestalAmethyst = (): Part[] => pedestal(0.7, [gem(0.14, "lilac"), move(turnZ(gem(0.1, "lilac-dark"), 0.5), 0.12, 0, 0.05), move(turnZ(gem(0.1, "blossom"), -0.5), -0.12, 0, 0)]);
export const pedestalGold = (): Part[] => pedestal(0.6, [hull([[-0.2, 0, -0.14], [0.2, 0, -0.12], [0.22, 0, 0.12], [-0.16, 0, 0.17], [-0.12, 0.22, -0.05], [0.1, 0.26, -0.04], [0.14, 0.15, 0.1], [-0.08, 0.18, 0.1]], "gold")]);
/** Stands on the ledge, and holds the ruby (an item of its own) up high. */
export const pillar = (): Part[] => pedestal(3, []);
export const ledgeRock = (): Part[] => [block(0.998, 0.98, 0.998, "cave", 0, 0, 0, 0), move(dome(0.3, 0.24, "cave-light", 7, 2), -0.12, 0.98, -0.1), move(dome(0.2, 0.18, "crag-dark", 7, 2), 0.24, 0.98, 0.2)];
export const crystalSteps = (): Part[] => [0, 1, 2, 3].map((i) => block(0.8, 0.25 * (i + 1), 0.25, (["wisp-pale", "ice", "wisp-blue", "dusk-blue"] as const)[i], 0, 0, 0.375 - i * 0.25, 0.02));
export const crystalSlope = (): Part[] => [hull([[-0.4, 0, 0.5], [0.4, 0, 0.5], [-0.4, 0, -0.5], [0.4, 0, -0.5], [-0.4, 1, -0.5], [0.4, 1, -0.5]], "ice"), ...[-1, 1].map((s) => beam([s * 0.42, 0.06, 0.46], [s * 0.42, 1.04, -0.46], 0.08, "wisp-blue"))];

// The garden.

export const giantTree = (): Part[] => [lathe([[0.95, 0], [0.55, 0.4], [0.45, 1.6], [0.6, 2.4]], 11, "bark"), ...around(5, 0.8, () => hull([[-0.12, 0, -0.3], [0.12, 0, -0.3], [0, 0.4, -0.35], [-0.05, 0, 0.4], [0.05, 0, 0.4]], "bark")), ...[[0, 2.1, 0, 1.6, 1.5], [-0.9, 1.9, 0.3, 0.95, 0.9], [0.95, 2, 0.1, 0.95, 0.95], [0.1, 1.9, 0.9, 0.9, 0.8], [0, 1.95, -0.9, 0.95, 1]].map(([x, y, z, r, h], i) => move(dome(r, h, i % 2 ? "leaf-light" : "carrot-top", 12, 4), x, y, z)), ...Array.from({ length: 7 }, (_, i) => beam([Math.sin(i * 0.9) * 1.25, 2.1, Math.cos(i * 0.9) * 1.25], [Math.sin(i * 0.9) * 1.27, 0.7 + (i % 3) * 0.3, Math.cos(i * 0.9) * 1.27], 0.035, "leaf"))];
export const vines = (): Part[] => [...[-0.42, 0.42].map((x) => move(prism(6, 0.05, 1.7, "bark"), x, 0, 0)), beam([-0.5, 1.7, 0], [0.5, 1.7, 0], 0.08, "bark"), ...[-0.32, -0.12, 0.08, 0.28].flatMap((x, i) => [beam([x, 1.68, 0], [x + 0.03, 0.65 + (i % 2) * 0.3, 0], 0.025, "leaf"), ...[1.4, 1.1, 0.9].map((y, k) => move(turnZ(block(0.11, 0.014, 0.07, "leaf-light", 0, 0, 0, 0.004), k % 2 ? 0.6 : -0.6), x + (k % 2 ? 0.05 : -0.05), y, 0)), move(dome(0.045, 0.04, i % 2 ? "mane-pink" : "lilac", 7, 2), x + 0.03, 0.65 + (i % 2) * 0.3, 0)])];
export const lichenRock = (): Part[] => [hull([[-0.4, 0, -0.25], [0.35, 0, -0.32], [0.42, 0, 0.2], [-0.25, 0, 0.36], [-0.28, 0.4, -0.1], [0.12, 0.5, -0.14], [0.24, 0.32, 0.12], [-0.12, 0.38, 0.18]], "rock"), ...([[-0.05, 0.42, 0.02, "flame"], [0.14, 0.44, -0.05, "moss"], [0.3, 0.2, 0.17, "herb-silver"], [-0.2, 0.3, 0.22, "carrot"]] as const).map(([x, y, z, c]) => move(dome(0.08, 0.035, c, 7, 2), x, y, z))];
export const pumpkin = (): Part[] => [...around(8, 0.16, () => scale(ball(0.17, "carrot"), 1, 0.95, 1)), move(turnZ(prism(5, 0.04, 0.14, "leaf", 0.025), 0.3), 0, 0.3, 0), move(turnY(block(0.2, 0.014, 0.12, "leaf-light", 0.14, 0, 0, 0.004), 0.7), 0, 0.32, 0)];
export const acorn = (): Part[] => [lathe([[0, 0], [0.12, 0.08], [0.17, 0.24], [0.16, 0.32]], 11, "crust"), move(dome(0.2, 0.13, "sal", 11, 3), 0, 0.31, 0), move(prism(5, 0.02, 0.09, "bark"), 0, 0.43, 0)];

// Things found and given (each its item's picture, too).

const stalks = (colour: Colour, tip: Part[], n = 5): Part[] => settled([...Array.from({ length: n }, (_, i) => { const lean = (i - (n - 1) / 2) * 0.16; return [move(turnZ(prism(4, 0.012, 0.34, colour), -lean), 0, 0, 0), ...at(tip, Math.sin(lean) * 0.36, 0.34 * Math.cos(lean), (i % 2) * 0.03)]; }).flat(), block(0.09, 0.05, 0.05, "ruby", 0, 0.1, 0, 0.01)]);
export const lavender = (): Part[] => stalks("sage", [0, 1, 2].map((i) => move(dome(0.032, 0.05, i % 2 ? "lilac-dark" : "lilac", 6, 2), 0, i * 0.05, 0)));
export const lanternFlower = (): Part[] => settled([beam([-0.18, 0, 0], [0, 0.42, 0], 0.025, "leaf"), beam([0, 0.42, 0], [0.16, 0.4, 0], 0.022, "leaf"), ...at(lanternBud(0.11), 0.16, 0.12, 0), ...at(lanternBud(0.08), -0.02, 0.18, 0.06)]);
export const driedFlower = (): Part[] => stalks("straw-dark", [...around(6, 0.035, () => move(turnX(block(0.03, 0.06, 0.012, "flower-pink", 0, 0, 0, 0.003), 0.7), 0, 0, 0)), dome(0.03, 0.025, "ochre", 7, 2)], 3);
export const grimoire = (): Part[] => [block(0.4, 0.1, 0.5, "cream", 0.01, 0.02, 0, 0.01), block(0.44, 0.03, 0.54, "aubergine", 0, 0.115, 0, 0.01), block(0.44, 0.03, 0.54, "aubergine", 0, 0, 0, 0.01), block(0.05, 0.14, 0.54, "aubergine", -0.21, 0, 0, 0.015), ...at(star(0.15, "horn-gold").map((p) => scale(p, 1, 0.3, 1)), 0.02, 0.145, 0), ...[-0.2, 0.2].map((z) => block(0.09, 0.15, 0.09, "horn-gold", 0.19, 0, z, 0.01))];
export const powder = (): Part[] => [lathe([[0.13, 0], [0.18, 0.07], [0.17, 0.2], [0.13, 0.24]], 12, "deep-blue"), move(dome(0.14, 0.1, "wisp-pale", 10, 3), 0, 0.23, 0), ...[[0.02, 0.36, 0.03, "flame"], [-0.1, 0.32, 0.05, "mane-pink"], [0.1, 0.3, 0, "wisp-blue"]].flatMap(([x, y, z, c]) => at(star(0.06, c as Colour), x as number, y as number, z as number))];
export const bigRuby = (): Part[] => [gem(0.24, "ruby"), ...[[-0.06, 0.3, 0.12]].map(([x, y, z]) => block(0.04, 0.04, 0.02, "white", x, y, z, 0.01))];
export const scaleOf = (): Part[] => settled([turnX(hull([[0, 0, 0], [-0.17, 0.14, 0], [0.17, 0.14, 0], [-0.15, 0.34, 0], [0.15, 0.34, 0], [0, 0.42, 0], [0, 0.22, 0.07]], "dragon-green"), -0.3), turnX(hull([[0, 0.1, 0.05], [-0.06, 0.2, 0.06], [0.06, 0.2, 0.06], [0, 0.3, 0.05], [0, 0.2, 0.085]], "flag-green"), -0.3)]);
export const castleKey = (): Part[] => [...key("horn-gold", 1.6), ...sized(witchHat(0.1, "aubergine", "carrot-top"), 1).map((p) => move(p, 0, 0.05, -0.12))];
export const pretzel = (): Part[] => [move(turnX(prism(7, 0.026, 0.42, "crust"), TURN), 0, 0.05, -0.28), ...[-0.1, -0.05, 0, 0.05, 0.1].map((x) => beam([x * 0.3, 0.05, 0.12], [x, 0.05, 0.36], 0.035, "straw-dark")), block(0.1, 0.07, 0.04, "crust", 0, 0.015, 0.13, 0.012), ...[-0.2, -0.08, 0.02].map((z) => block(0.018, 0.018, 0.018, "white", 0.01, 0.075, z, 0.003))];
export const candiedApple = (): Part[] => [ball(0.17, "ruby"), move(lathe([[0, 0], [0.13, 0.06], [0.174, 0.15], [0.172, 0.19]], 11, "lilac-dark"), 0, 0, 0), ...around(7, 0.165, (i) => block(0.02, 0.02, 0.02, i % 2 ? "wisp-pale" : "mane-pink", 0, 0.1 + (i % 3) * 0.03, 0, 0.004)), move(prism(6, 0.018, 0.28, "straw"), 0, 0.3, 0)];
export const candyCorn = (): Part[] => [lathe([[0.12, 0], [0.24, 0.1], [0.22, 0.12]], 12, "aubergine"), ...Array.from({ length: 6 }, (_, i) => { const x = Math.sin(i * 1.05) * 0.1 * (i ? 1 : 0), z = Math.cos(i * 1.05) * 0.1 * (i ? 1 : 0); return [move(prism(5, 0.055, 0.05, "flame", 0.045), x, 0.1, z), move(prism(5, 0.045, 0.05, "carrot", 0.03), x, 0.15, z), move(prism(5, 0.03, 0.045, "white", 0.005), x, 0.2, z)]; }).flat()];
export const cup = (): Part[] => [prism(14, 0.19, 0.02, "horn-gold", 0.21), move(lathe([[0.07, 0], [0.13, 0.06], [0.15, 0.16], [0.13, 0.16]], 13, "wisp-blue"), 0, 0.02, 0), move(prism(13, 0.13, 0.012, "ochre"), 0, 0.15, 0), move(turnX(prism(8, 0.05, 0.022, "wisp-blue"), TURN), 0.17, 0.1, -0.01), ...star(0.05, "flame").map((p) => move(p, 0, 0.27, 0))];
/** One of the library's books, in its colour, with its picture. */
export const libraryBook = (cover: Colour, picture: Part[]) => (): Part[] => settled([block(0.36, 0.09, 0.44, "cream", 0.01, 0.016, 0, 0.008), block(0.39, 0.024, 0.48, cover, 0, 0.1, 0, 0.008), block(0.39, 0.024, 0.48, cover, 0, 0, 0, 0.008), block(0.04, 0.12, 0.48, cover, -0.185, 0, 0, 0.012), ...at(sized(picture, 0.5), 0.01, 0.124, 0.02)]);
export const bookFees = libraryBook("deep-blue", bunch("mane-pink"));
export const bookChene = libraryBook("carrot-top", acorn());
export const bookGland = libraryBook("flag-yellow", sized(pumpkin(), 0.8));
export const bookBelle = libraryBook("mane-pink", [prism(9, 0.18, 0.1, "horn-gold", 0.2), ...around(5, 0.18, () => move(prism(4, 0.05, 0.14, "horn-gold", 0.004), 0, 0.1, 0))]);
export const bookAlibaba = libraryBook("flag-red", [lathe([[0.1, 0], [0.18, 0.12], [0.16, 0.26], [0.09, 0.34], [0.11, 0.38]], 11, "terracotta")]);
