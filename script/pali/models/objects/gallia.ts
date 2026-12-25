// Insomnia's Gallia (pure): mint meadows and rose paths under a lilac dusk,
// burrows with round doors, a house of cheese, carrot towers, mushroom
// houses, a white town for unicorns, and a dark teal forest; what stands in
// the way there until a spell is cast; the things you find; and the beds of
// every country, that lead there and back. Doors towards +z.
import { around, beam, block, dome, hull, lathe, move, prism, standing, turnX, turnY, turnZ, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { building, window } from "./buildings.ts";
import { pebbles, plain, through } from "./ground.ts";
import { key } from "./quebec.ts";

const blade = (x: number, z: number, colour: Colour, h = 0.06): Part => move(turnY(prism(3, 0.03, h, colour, 0), x * 7), x, -0.005, z);
const petal = (x: number, z: number, colour: Colour): Part => block(0.05, 0.012, 0.05, colour, x, -0.004, z, 0.005);

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/dream-grass": () => plain("dream-grass", blade(-0.25, 0.2, "dream-grass-dark"), blade(0.28, -0.3, "dream-grass-dark"), blade(-0.3, -0.25, "dream-grass-dark"), petal(0.15, 0.28, "blossom"), petal(-0.1, -0.05, "white")),
  "ground/dream-path": () => plain("dream-path", ...pebbles([[-0.28, 0.2], [0.22, 0.3], [0.3, -0.24], [-0.12, -0.3], [0.02, 0.02]], ["dream-pebble", "white", "lilac"])),
  "ground/moss": () => plain("moss", blade(-0.2, 0.25, "moss-dark", 0.09), blade(0.3, -0.2, "moss-dark", 0.09), blade(0.05, -0.32, "teal-leaf", 0.1), petal(-0.3, -0.12, "wisp-blue")),
  "ground/ice": () => plain("ice", block(0.3, 0.006, 0.02, "white", 0.05, -0.002, 0.1, 0), block(0.02, 0.006, 0.24, "white", -0.18, -0.002, -0.12, 0)),
};

// Plants.

/** A round tree of soft clouds of leaves, on a twisted lilac trunk. */
export function dreamTree(leaf: Colour = "blossom", dark: Colour = "lilac"): Part[] {
  const cloud = (r: number, x: number, y: number, z: number, c: Colour) => move(lathe([[r * 0.55, 0], [r, r * 0.5], [r * 0.95, r * 1.0], [r * 0.5, r * 1.5], [0, r * 1.6]], 9, c), x, y, z);
  return [prism(6, 0.1, 0.5, "night-trunk", 0.06), cloud(0.34, 0, 0.42, 0, leaf), cloud(0.22, 0.2, 0.62, 0.1, dark), cloud(0.2, -0.18, 0.7, -0.06, leaf), cloud(0.17, 0.02, 0.88, 0.04, dark)];
}

/** A tree of the forest of Brocélidort: tall, dark, leaning, with one knot like a sleepy eye. */
export function nightTree(): Part[] {
  const tier = (r: number, y: number, x: number) => move(lathe([[r * 0.6, 0], [r, 0.08], [r * 0.55, 0.3], [0.03, 0.46]], 8, y > 0.8 ? "teal-leaf" : "teal-dark"), x, y, 0);
  return [prism(6, 0.13, 0.6, "night-trunk", 0.08), block(0.09, 0.05, 0.03, "mushroom-stem", 0, 0.24, 0.1, 0.012), block(0.05, 0.02, 0.02, "eye", 0, 0.245, 0.118, 0.004), tier(0.42, 0.42, 0), tier(0.34, 0.72, 0.03), tier(0.24, 1.0, 0.06)];
}

/** A flower as tall as a bunny. */
export function giantFlower(): Part[] {
  const flower = (x: number, z: number, h: number, c: Colour) => [move(prism(5, 0.022, h, "leaf-light", 0.018), x, 0, z), ...around(6, 0.1, () => move(turnX(block(0.1, 0.03, 0.13, c, 0, 0, 0, 0.012), -0.35), 0, 0, 0)).map((p) => move(p, x, h, z)), move(dome(0.06, 0.05, "flame", 8, 2), x, h + 0.01, z), move(turnZ(block(0.16, 0.02, 0.07, "leaf-light", 0, 0, 0, 0.008), 0.5), x + 0.08, h * 0.4, z)];
  return standing([...flower(-0.17, 0.1, 0.5, "mane-pink"), ...flower(0.19, -0.1, 0.66, "lilac"), ...flower(0.12, 0.26, 0.32, "white")]);
}

const toadstool = (x: number, z: number, s: number, cap: Colour, spots: Colour): Part[] => [
  move(prism(8, 0.06 * s, 0.22 * s, "mushroom-stem", 0.045 * s), x, 0, z), move(lathe([[0.05 * s, 0], [0.18 * s, 0], [0.19 * s, 0.04 * s], [0.12 * s, 0.13 * s], [0, 0.17 * s]], 10, cap), x, 0.19 * s, z),
  ...[0, 2.1, 4.2].map((a) => move(dome(0.03 * s, 0.03 * s, spots, 6, 2), x + Math.sin(a) * 0.1 * s, 0.29 * s, z + Math.cos(a) * 0.1 * s)),
];

/** Three toadstools. */
export const toadstools = (): Part[] => [...toadstool(-0.12, 0, 1.5, "mushroom-red", "white"), ...toadstool(0.2, 0.14, 0.95, "mushroom-gold", "cream"), ...toadstool(0.14, -0.2, 0.7, "mushroom-red", "white")];

/** A lantern mushroom, whose cap glows. */
export const lanternMushroom = (): Part[] => [prism(8, 0.06, 0.5, "night-trunk", 0.04), move(lathe([[0.06, 0], [0.2, 0], [0.21, 0.05], [0.14, 0.15], [0, 0.2]], 10, "wisp-blue"), 0, 0.46, 0), move(prism(10, 0.14, 0.03, "wisp-pale"), 0, 0.44, 0)];

// Lapin-Perdu.

const roundDoor = (x: number, z: number, colour: Colour, y = 0.06): Part[] => [move(turnX(prism(14, 0.29, 0.05, "sal-light"), Math.PI / 2), x, y + 0.26, z), move(turnX(prism(14, 0.24, 0.06, colour), Math.PI / 2), x, y + 0.26, z + 0.012), block(0.03, 0.03, 0.03, "horn-gold", x + 0.13, y + 0.25, z + 0.08, 0.008)];
const roundWindow = (x: number, y: number, z: number): Part[] => [move(turnX(prism(10, 0.13, 0.04, "sal-light"), Math.PI / 2), x, y, z), move(turnX(prism(10, 0.095, 0.05, "window-warm"), Math.PI / 2), x, y, z + 0.01), block(0.18, 0.018, 0.02, "sal-light", x, y - 0.009, z + 0.055, 0), block(0.018, 0.18, 0.02, "sal-light", x, y - 0.09, z + 0.055, 0)];

function mound(door: Colour): Part[] {
  const hill = move(lathe([[1.42, 0], [1.4, 0.22], [1.22, 0.6], [0.85, 0.95], [0.35, 1.12], [0, 1.15]], 16, "dream-grass-dark"), 0, 0, 0);
  const front = 1.02;
  const squash = { ...hill, corners: hill.corners.map(([x, y, z]) => [x, y, z * 0.72 + 0.35] as const) };
  return [squash, block(1.9, 0.72, 0.2, "clapboard", 0, 0, front + 0.2, 0.06), block(2.04, 0.09, 0.32, "sal-light", 0, 0.7, front + 0.2, 0.03), ...roundDoor(0, front + 0.3, door), ...roundWindow(-0.62, 0.4, front + 0.3), ...roundWindow(0.62, 0.4, front + 0.3),
    block(0.6, 0.05, 0.14, "stone-light", 0, 0, front + 0.38, 0.015), block(0.16, 0.4, 0.16, "brick", 0.6, 0.85, 0.2, 0.02), block(0.2, 0.05, 0.2, "stone-light", 0.6, 1.23, 0.2, 0.01),
    ...[[-0.7, 0.62, 0.9], [-0.2, 1.02, 0.5], [0.15, 0.85, 0.85], [1.0, 0.4, 0.6]].map(([x, y, z], i) => move(dome(0.06, 0.05, i % 2 ? "white" : "blossom", 6, 2), x, y, z))];
}

/** A bunny's burrow, 3 × 2 cells (half a cell towards +z): a grassy hill with a round door and warm windows. */
export const burrow = (): Part[] => mound("cloth-sky");

/** The bakery, a burrow with a striped awning and loaves on a shelf outside, the same size. */
export function bakery(): Part[] {
  const front = 1.34;
  const awning = Array.from({ length: 8 }, (_, i) => {
    const x = -0.875 + i * 0.25, w = 0.125;
    return hull([[x - w, 0.84, front], [x + w, 0.84, front], [x - w, 0.68, front + 0.12], [x + w, 0.68, front + 0.12], [x - w, 0.87, front], [x + w, 0.87, front], [x - w, 0.65, front + 0.12], [x + w, 0.65, front + 0.12]], i % 2 ? "white" : "carrot");
  });
  const loaf = (x: number, y: number) => move(turnZ(lathe([[0, 0], [0.04, 0.02], [0.045, 0.1], [0.04, 0.18], [0, 0.2]], 7, "crust"), Math.PI / 2), x + 0.1, y, front + 0.05);
  return [...mound("carrot"), ...awning, ...[-0.85, -0.6, 0.45, 0.7].map((x) => loaf(x, 0.19)), ...[-0.62, 0.62].map((x) => block(0.54, 0.03, 0.12, "sal-light", x, 0.12, front + 0.05, 0.008))];
}

/** Madame Tomme's shop, 3 × 2 cells (half a cell towards +z): an enormous wedge of cheese. */
export function cheeseHouse(): Part[] {
  const f = 1.2, b = -0.3, x = 1.3;
  const hole = (at: number, y: number, r: number) => move(turnX(prism(10, r, 0.03, "cheese-dark"), Math.PI / 2), at, y, f);
  return [hull([[-x, 0, f], [x, 0, f], [-x, 0, b], [x, 0, b], [-x, 0.7, f], [x, 1.45, f], [-x, 0.7, b], [x, 1.45, b]], "cheese"), hull([[-x - 0.05, 0.68, f + 0.05], [x + 0.05, 1.45, f + 0.05], [-x - 0.05, 0.68, b - 0.05], [x + 0.05, 1.45, b - 0.05], [-x - 0.05, 0.76, f + 0.05], [x + 0.05, 1.54, f + 0.05], [-x - 0.05, 0.76, b - 0.05], [x + 0.05, 1.54, b - 0.05]], "carrot"),
    hole(-0.95, 0.5, 0.1), hole(0.95, 1.05, 0.15), hole(0.55, 0.85, 0.07), hole(-0.35, 0.72, 0.08), ...roundDoor(-0.35, f, "cloth-red", 0.03).slice(0, 3), ...roundWindow(0.6, 0.4, f + 0.01)];
}

/** A white picket fence, along x. */
export const pickets = (): Part[] => [...[-0.375, -0.125, 0.125, 0.375].flatMap((x) => [block(0.13, 0.36, 0.04, "white", x, 0, 0, 0.01), move(prism(4, 0.09, 0.08, "white", 0), x, 0.35, 0)]), block(1, 0.05, 0.03, "cloud-white", 0, 0.1, -0.03, 0.005), block(1, 0.05, 0.03, "cloud-white", 0, 0.24, -0.03, 0.005)];

/** An arch of flowers over a way out (nothing blocks beneath it). */
export function flowerArch(): Part[] {
  const bow = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI);
  return [...[-0.46, 0.46].map((x) => block(0.07, 0.75, 0.07, "white", x, 0, 0, 0.012)), ...bow.map((a, i) => move(dome(0.1, 0.12, (["mane-pink", "white", "lilac"] as Colour[])[i % 3], 7, 3), Math.cos(a) * 0.46, 0.72 + Math.sin(a) * 0.36, 0)), ...bow.slice(0, 8).map((a, i) => beam([Math.cos(a) * 0.46, 0.76 + Math.sin(a) * 0.36, 0], [Math.cos(bow[i + 1]) * 0.46, 0.76 + Math.sin(bow[i + 1]) * 0.36, 0], 0.06, "leaf-light"))];
}

/** The picnic blanket: red and white squares, plates and a cushion. */
export const blanket = (): Part[] => [...Array.from({ length: 16 }, (_, i) => block(0.23, 0.014, 0.23, (i + Math.floor(i / 4)) % 2 ? "white" : "cloth-red", -0.345 + (i % 4) * 0.23, 0, -0.345 + Math.floor(i / 4) * 0.23, 0)), ...[[-0.2, 0.15], [0.2, -0.12]].map(([x, z]) => move(lathe([[0.07, 0], [0.1, 0.015], [0.1, 0.022]], 10, "dusk-blue"), x, 0.014, z)), move(prism(8, 0.035, 0.07, "mint", 0.04), 0.05, 0.014, 0.25)];

/** A fountain, 3 × 3 cells: a round basin, and water from a stone carrot. */
export const fountain = (): Part[] => [lathe([[1.25, 0], [1.25, 0.26], [1.12, 0.3], [1.05, 0.26], [1.05, 0.16], [0, 0.16]], 18, "stone-light"), move(prism(18, 1.05, 0.03, "stream-blue"), 0, 0.17, 0), move(prism(10, 0.2, 0.34, "stone-light", 0.14), 0, 0.16, 0), move(lathe([[0.02, 0], [0.13, 0.32], [0.16, 0.5], [0.09, 0.56], [0, 0.57]], 10, "carrot"), 0, 0.46, 0),
  ...around(4, 0.1, () => move(turnX(prism(4, 0.04, 0.22, "carrot-top", 0.005), 0.4), 0, 0.98, 0)), ...around(6, 0.3, () => move(turnX(block(0.03, 0.34, 0.03, "ice", 0, 0, 0, 0.01), 0.55), 0, 0.2, 0))];

// Toulapin.

/** A tower in a carrot, for a bunny of ambition: one cell, and very tall. */
export const carrotTower = (): Part[] => [lathe([[0.3, 0], [0.42, 0.12], [0.44, 0.6], [0.38, 1.1], [0.24, 1.3], [0, 1.34]], 11, "carrot"), ...[0.4, 0.75, 1.0].map((y, i) => block(0.2, 0.02, 0.02, "terracotta", i % 2 ? 0.2 : -0.18, y, 0.38 - i * 0.02, 0.004)), ...around(5, 0.08, () => move(turnX(prism(4, 0.07, 0.5, "carrot-top", 0.01), 0.35), 0, 1.25, 0)), ...roundDoor(0, 0.4, "leaf-light", 0.03), ...roundWindow(0, 0.85, 0.36)];

/** Vanille's ice-cream cart: a pink cart with a parasol and an enormous cone. */
export const iceCreamCart = (): Part[] => [block(0.72, 0.36, 0.42, "blossom", 0, 0.14, 0, 0.04), block(0.78, 0.05, 0.48, "white", 0, 0.48, 0, 0.012), ...[-0.24, 0.24].flatMap((x) => [move(turnY(move(turnZ(prism(10, 0.13, 0.05, "white"), Math.PI / 2), 0.025, 0, 0), Math.PI / 2), x, 0.13, 0.25)]), ...(["mushroom-stem", "ear-pink", "mint"] as Colour[]).map((c, i) => move(dome(0.085, 0.08, c, 9, 3), -0.2 + i * 0.2, 0.52, 0.06)), beam([0, 0.5, -0.12], [0, 1.15, -0.12], 0.03, "white"),
  ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2; return hull([[0, 1.3, -0.12], [Math.sin(a) * 0.5, 1.08, Math.cos(a) * 0.5 - 0.12], [Math.sin(b) * 0.5, 1.08, Math.cos(b) * 0.5 - 0.12], [0, 1.24, -0.12]], i % 2 ? "white" : "mane-pink"); })];

/** A bed of enormous carrots, their tops showing. */
export const carrotPatch = (): Part[] => [block(0.94, 0.07, 0.94, "earth", 0, 0, 0, 0.03), ...[-0.28, 0, 0.28].flatMap((x) => [-0.24, 0.2].flatMap((z) => [move(prism(7, 0.07, 0.07, "carrot", 0.05), x, 0.06, z), ...[0, 2.1, 4.2].map((a) => move(turnY(turnX(prism(3, 0.03, 0.2, "carrot-top", 0), 0.4), a), x, 0.11, z))]))];

// Oreillac-la-Licorne.

/** The town hall, 3 × 2 cells (half a cell towards +z): white walls and a spiral horn of a spire. */
export function unicornHall(): Part[] {
  const oz = 0.45, front = oz + 0.76;
  const horn = Array.from({ length: 6 }, (_, i) => move(turnY(prism(8, 0.26 - i * 0.04, 0.24, i % 2 ? "horn-gold" : "cream", 0.23 - i * 0.04), i * 0.3), 0, 2.0 + i * 0.23, oz));
  return [...building(2.5, 1.5, 1.2, 0, oz, "white", "lilac", { band: "horn-gold", rise: 0.5, hipped: true }), block(0.7, 1.95, 0.7, "white", 0, 0.05, oz, 0.03), block(0.78, 0.07, 0.78, "horn-gold", 0, 1.95, oz, 0.015), ...horn,
    ...[-0.85, -0.45, 0.45, 0.85].flatMap((x) => [...window(x, 0.36, front, 0.16, 0.36, "mane-pink"), ...window(x, 0.9, front, 0.16, 0.22, "mane-pink")]), ...roundDoor(0, front, "lilac-dark", 0.1), block(0.8, 0.06, 0.3, "horn-gold", 0, 0, front + 0.14, 0.012)];
}

/** The sheriff's office, 3 × 2 cells (half a cell towards +z): planks, a porch, and a star over the door (his own is lost). */
export function sheriffOffice(): Part[] {
  const oz = 0.35, front = oz + 0.61;
  return [...building(2.4, 1.2, 1.0, 0, oz, "pine-wood", "sal", { band: "sal-light", rise: 0.35 }), block(2.5, 0.55, 0.08, "pine-wood", 0, 1.0, front + 0.02, 0.012), block(2.56, 0.06, 0.12, "sal", 0, 1.53, front + 0.02, 0.01), ...star(0.2, "horn-gold").map((p) => move(turnX(p, Math.PI / 2), 0, 1.27, front + 0.06)),
    block(2.5, 0.07, 0.5, "sal-light", 0, 0, front + 0.25, 0.01), ...[-1.15, 1.15].map((x) => block(0.07, 0.85, 0.07, "sal", x, 0.05, front + 0.44, 0.01)), move(turnX(block(2.5, 0.04, 0.55, "sal", 0, 0, 0, 0.01), 0.15), 0, 0.9, front + 0.24), block(0.42, 0.62, 0.05, "sal", 0, 0.1, front, 0.01), ...window(-0.75, 0.36, front, 0.3, 0.28, "sal"), ...[-0.08, 0, 0.08].map((dx) => block(0.018, 0.28, 0.02, "steel-dark", 0.75 + dx, 0.36, front + 0.03, 0)), ...window(0.75, 0.36, front, 0.3, 0.28, "sal")];
}

/** A house for a unicorn, 3 × 2 cells (half a cell towards +z): white, with a lilac roof and a wide door. */
export const stable = (): Part[] => [...building(2.4, 1.3, 0.9, 0, 0.45, "cloud-white", "lilac-dark", { band: "blossom", rise: 0.65 }), block(0.62, 0.74, 0.05, "mane-pink", -0.4, 0.08, 1.11, 0.02), block(0.02, 0.7, 0.06, "white", -0.4, 0.1, 1.115, 0), ...[0.35, 0.85].flatMap((x) => window(x, 0.4, 1.11, 0.2, 0.26, "lilac")), block(0.9, 0.1, 0.12, "sal-light", 0.6, 0.18, 1.18, 0.02), ...[0.3, 0.5, 0.7, 0.9].map((x, i) => move(dome(0.06, 0.07, i % 2 ? "mane-pink" : "white", 6, 2), x, 0.27, 1.18))];

// Chanterelle-sous-Bois, and the crossroads.

/** A house in a mushroom, 3 × 3 cells: a fat pale stem and a wide spotted cap. */
export function mushroomHouse(cap: Colour = "mushroom-red", spots: Colour = "white"): Part[] {
  const f = 0.86;
  const spot = (angle: number, r: number, y: number, size: number) => move(lathe([[0, -size * 0.7], [size * 0.8, -size * 0.4], [size, 0], [size * 0.8, size * 0.4], [0, size * 0.7]], 9, spots), Math.sin(angle) * r, 0.85 + y, Math.cos(angle) * r);
  return [lathe([[0.86, 0], [0.95, 0.15], [0.84, 0.55], [0.74, 0.95]], 14, "mushroom-stem"), move(lathe([[0.7, 0.04], [1.38, 0], [1.42, 0.14], [1.18, 0.55], [0.62, 0.92], [0, 1.04]], 16, cap), 0, 0.85, 0), ...[0.4, 1.5, 2.6, 3.7, 4.9, 5.7].map((a, i) => spot(a, i % 2 ? 0.86 : 1.16, i % 2 ? 0.72 : 0.5, i % 2 ? 0.17 : 0.22)), spot(0.6, 0.3, 0.95, 0.18),
    ...roundDoor(0, f, "leaf-light", 0.03), ...roundWindow(-0.5, 0.5, 0.72), ...roundWindow(0.5, 0.5, 0.72), block(0.7, 0.05, 0.3, "stone-light", 0, 0, 1.06, 0.015)];
}

/** The inn of Chanterelle: the same, golden. */
export const mushroomInn = (): Part[] => mushroomHouse("mushroom-gold", "cream");

/** A low round table, two toadstools to sit on, and a cake. */
export const partyTable = (): Part[] => [move(prism(6, 0.05, 0.24, "sal", 0.04), 0, 0, 0), move(prism(12, 0.32, 0.04, "sal-light"), 0, 0.24, 0), move(prism(12, 0.15, 0.09, "blossom"), 0, 0.28, 0), move(prism(12, 0.1, 0.07, "white"), 0, 0.37, 0), move(prism(6, 0.012, 0.08, "carrot"), 0, 0.44, 0), ...toadstool(-0.4, 0.05, 0.6, "mushroom-gold", "cream"), ...toadstool(0.4, 0.05, 0.6, "mushroom-red", "white")];

/** Paper lanterns on a string between two posts. */
export const lanterns = (): Part[] => [...[-0.46, 0.46].map((x) => block(0.05, 0.95, 0.05, "sal-light", x, 0, 0, 0.01)), beam([-0.46, 0.92, 0], [0, 0.78, 0], 0.014, "timber"), beam([0, 0.78, 0], [0.46, 0.92, 0], 0.014, "timber"), ...(["mane-pink", "flame", "wisp-blue"] as Colour[]).map((c, i) => move(lathe([[0.03, 0], [0.08, 0.05], [0.08, 0.1], [0.03, 0.15]], 8, c), -0.26 + i * 0.26, 0.64 + (i === 1 ? -0.03 : 0.04), 0))];

/** A signpost with arms to the four winds. */
export const crossroads = (): Part[] => [prism(6, 0.05, 1.15, "sal", 0.04), move(prism(6, 0.07, 0.07, "horn-gold", 0), 0, 1.15, 0), ...[0, 1, 2, 3].map((i) => move(turnY(hull([[0, 0, -0.012], [0.36, 0, -0.012], [0.44, 0.055, 0], [0.36, 0.11, -0.012], [0, 0.11, -0.012], [0, 0, 0.012], [0.36, 0, 0.012], [0.36, 0.11, 0.012], [0, 0.11, 0.012]], (["mane-pink", "wisp-blue", "horn-gold", "lilac"] as Colour[])[i]), (i * Math.PI) / 2 + 0.2), 0, 0.98 - i * 0.14, 0))];

/** A rainbow, 3 × 1 cells, from the grass and back to it. */
export const rainbow = (): Part[] => (["flag-red", "carrot", "flame", "carrot-top", "mid-blue", "lilac-dark"] as Colour[]).flatMap((c, i) => {
  const r = 1.35 - i * 0.085, n = 14;
  const at = (k: number) => [Math.cos((k / n) * Math.PI) * r, Math.sin((k / n) * Math.PI) * r, 0] as const;
  return Array.from({ length: n }, (_, k) => hull([[...at(k)], [...at(k + 1)]].flatMap(([x, y]) => [[x, y, -0.05], [x, y, 0.05], [(x * (r + 0.09)) / r, (y * (r + 0.09)) / r, -0.05], [(x * (r + 0.09)) / r, (y * (r + 0.09)) / r, 0.05]] as [number, number, number][]), c));
});

// In the way until a spell is cast.

/** A shadow with nobody to cast it: a dark, drowsy lump with two pale eyes. */
export const shadow = (): Part[] => [lathe([[0.46, 0], [0.48, 0.12], [0.4, 0.42], [0.28, 0.72], [0.12, 0.92], [0, 0.96]], 10, "shadow-1"), ...[0.6, 2.4, 4.1, 5.4].map((a) => move(lathe([[0.18, 0], [0.19, 0.08], [0.08, 0.28], [0, 0.32]], 7, "shadow-2"), Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32)), ...[-0.1, 0.1].map((x) => block(0.07, 0.05, 0.03, "wisp-pale", x, 0.55, 0.33, 0.012))];

/** A stream through the forest, flowing along x from cell to cell. */
export const stream = (): Part[] => [through(block(1, 0.03, 1, "moss-dark", 0, 0, 0, 0)), through(block(1, 0.02, 0.84, "stream-blue", 0, 0.02, 0, 0)), block(0.3, 0.005, 0.03, "ice", -0.15, 0.04, 0.15, 0), block(0.22, 0.005, 0.03, "ice", 0.2, 0.04, -0.18, 0)];

/** Where the stream is narrow, with stepping stones too far apart. */
export const ford = (): Part[] => [...stream(), ...[-0.26, 0.26].map((z) => move(prism(8, 0.13, 0.06, "stone-light", 0.1), 0, 0.03, z)), ...[-0.36, 0.38].map((x) => block(0.05, 0.12, 0.05, "wisp-blue", x, 0, 0.44, 0.01))];

/** Brambles: arching stems with thorns, too thick to pass. */
export const brambles = (): Part[] => standing([...[0.2, 1.3, 2.5, 3.6, 4.9].flatMap((a, i) => {
  const r = 0.38, h = 0.34 + (i % 3) * 0.12, p = [Math.sin(a) * r, 0, Math.cos(a) * r] as const, q = [Math.sin(a) * 0.12, h, Math.cos(a) * 0.12] as const, e = [Math.sin(a + 2.6) * r, 0.06, Math.cos(a + 2.6) * r] as const;
  return [beam(p, q, 0.055, "thorn"), beam(q, e, 0.05, "thorn"), move(prism(4, 0.03, 0.1, "horn", 0), q[0], h, q[2]), move(turnZ(prism(4, 0.025, 0.09, "horn", 0), 1), (q[0] + e[0]) / 2, h * 0.6, (q[2] + e[2]) / 2)];
}), ...[[0.2, 0.2], [-0.25, 0.1], [0.05, -0.28]].map(([x, z]) => move(dome(0.05, 0.05, "ruby", 6, 2), x, 0.14, z))]);

/** A troublesome boulder that ends the road for now: a sleepy stone with moss on its head. */
export const roadblock = (): Part[] => [lathe([[0.42, 0], [0.48, 0.2], [0.4, 0.55], [0.2, 0.72], [0, 0.75]], 8, "rock"), move(dome(0.26, 0.12, "moss", 8, 2), 0, 0.64, 0), ...[-0.12, 0.12].map((x) => block(0.1, 0.02, 0.03, "rock-dark", x, 0.4, 0.42, 0.004)), block(0.08, 0.05, 0.03, "rock-dark", 0, 0.24, 0.44, 0.01)];

// Beds.

const bedOf = (frame: Colour, sheet: Colour, cover: Colour): Part[] => [block(0.62, 0.14, 0.94, frame, 0, 0.04, 0, 0.02), ...[-0.27, 0.27].flatMap((x) => [-0.43, 0.43].map((z) => block(0.06, 0.1, 0.06, frame, x, 0, z, 0.01))), block(0.62, 0.42, 0.06, frame, 0, 0.04, -0.46, 0.02), block(0.62, 0.26, 0.05, frame, 0, 0.04, 0.46, 0.015), block(0.56, 0.08, 0.86, sheet, 0, 0.15, 0, 0.025), block(0.4, 0.05, 0.18, "white", 0, 0.215, -0.32, 0.02), block(0.6, 0.06, 0.5, cover, 0, 0.18, 0.16, 0.02)];

/** A plain wooden bed with a woollen blanket. */
export const bed = (): Part[] => bedOf("pine-wood", "white", "cloth-sky");

/** A dream's bed: lilac, and as soft as a cloud. */
export const dreamBed = (): Part[] => [...bedOf("lilac", "cloud-white", "blossom"), ...[[-0.32, 0.38], [0.32, 0.3], [-0.33, -0.1], [0.33, -0.25]].map(([x, z]) => move(dome(0.13, 0.13, "cloud-white", 8, 3), x, 0, z))];

/** A futon laid out on the floor. */
export const futon = (): Part[] => [block(0.62, 0.07, 0.94, "white", 0, 0, 0, 0.025), block(0.64, 0.06, 0.62, "indigo", 0, 0.05, 0.14, 0.025), block(0.3, 0.06, 0.15, "wall-cream", 0, 0.065, -0.34, 0.025)];

/** A sleeping mat of woven reeds, with a rolled cloth for the head. */
export const sleepingMat = (): Part[] => [block(0.58, 0.025, 0.94, "straw", 0, 0, 0, 0.006), ...[-0.3, 0, 0.3].map((z) => block(0.585, 0.028, 0.03, "straw-dark", 0, 0, z, 0)), block(0.36, 0.08, 0.13, "whitewash", 0, 0.02, -0.36, 0.03), block(0.54, 0.03, 0.4, "cloth-mustard", 0, 0.02, 0.2, 0.01)];

// Things found and given (each its item's picture, too).

/** A star of radius r lying flat, its top at about r / 4. */
export const star = (r: number, colour: Colour): Part[] => around(5, 0, () => hull([[0, 0, r], [r * 0.24, 0, r * 0.32], [-r * 0.24, 0, r * 0.32], [0, r * 0.22, r * 0.1], [0, 0, -r * 0.3]], colour));

export const gateKey = (): Part[] => [...key("horn-gold", 1.3), move(dome(0.04, 0.04, "carrot", 6, 2), 0, 0.02, -0.1)];
export const baguette = (): Part[] => [move(turnX(lathe([[0, 0], [0.045, 0.03], [0.055, 0.3], [0.045, 0.57], [0, 0.6]], 8, "crust"), Math.PI / 2), 0, 0.055, -0.3), ...[-0.18, -0.06, 0.06, 0.18].map((z) => move(turnY(block(0.07, 0.014, 0.018, "cream", 0, 0, 0, 0.003), 0.6), 0, 0.1, z))];
export const cheese = (): Part[] => [hull([[0, 0, -0.2], [-0.15, 0, 0.18], [0.15, 0, 0.18], [0, 0.17, -0.2], [-0.15, 0.17, 0.18], [0.15, 0.17, 0.18]], "cheese"), move(dome(0.03, 0.012, "cheese-dark", 8, 2), 0, 0.165, 0.05), move(dome(0.022, 0.012, "cheese-dark", 8, 2), 0.05, 0.165, 0.12), ...[-0.06, 0.05].map((x) => move(turnX(prism(8, 0.03, 0.012, "cheese-dark"), Math.PI / 2), x, 0.08, 0.176))];
export const tea = (): Part[] => [lathe([[0.1, 0], [0.16, 0.05], [0.17, 0.13], [0.12, 0.21], [0, 0.23]], 11, "mint"), move(dome(0.03, 0.04, "white", 7, 2), 0, 0.22, 0), beam([0.14, 0.08, 0], [0.27, 0.19, 0], 0.045, "mint"), beam([-0.15, 0.17, 0], [-0.24, 0.15, 0], 0.025, "mint"), beam([-0.24, 0.15, 0], [-0.16, 0.05, 0], 0.025, "mint"), ...[-0.05, 0.05].map((x) => move(dome(0.02, 0.012, "white", 6, 2), x, 0.1, 0.16))];
export const picnicBasket = (): Part[] => [block(0.44, 0.2, 0.3, "straw", 0, 0, 0, 0.03), block(0.46, 0.03, 0.32, "straw-dark", 0, 0.18, 0, 0.008), block(0.3, 0.02, 0.34, "cloth-red", 0.04, 0.2, 0, 0.006), beam([-0.21, 0.18, 0], [-0.12, 0.36, 0], 0.03, "straw-dark"), beam([-0.12, 0.36, 0], [0.12, 0.36, 0], 0.03, "straw-dark"), beam([0.12, 0.36, 0], [0.21, 0.18, 0], 0.03, "straw-dark"), ...baguette().map((p) => move(turnX(p, -0.9), -0.12, 0.26, 0))];
const sprig = (leaf: Colour, bloom: Colour | null): Part[] => [...[-0.1, 0, 0.1].flatMap((x, i) => [move(turnZ(prism(4, 0.014, 0.3, "leaf", 0.008), -x * 2.5), x * 0.6, 0, i * 0.04 - 0.04), ...[0.1, 0.18, 0.26].map((y, k) => move(turnZ(block(0.12, 0.02, 0.06, leaf, 0, 0, 0, 0.008), k % 2 ? 0.4 : -0.4), x * 0.6 + x * y * 2.5, y, i * 0.04 - 0.04)), ...(bloom ? [move(dome(0.045, 0.06, bloom, 7, 3), x * 0.6 + x * 0.8, 0.29, i * 0.04 - 0.04)] : [])])];
export const mint = (): Part[] => standing(sprig("carrot-top", null));
export const herb = (bloom: Colour) => (): Part[] => standing(sprig("moss-dark", bloom));
export const bigCarrot = (): Part[] => [move(turnZ(lathe([[0, 0], [0.05, 0.15], [0.085, 0.4], [0.05, 0.46], [0, 0.47]], 9, "carrot"), Math.PI / 2), 0.24, 0.085, 0), ...[-0.3, 0, 0.3].map((a) => move(turnY(turnZ(prism(4, 0.03, 0.2, "carrot-top", 0.005), Math.PI / 2 + 0.2), a), -0.22, 0.07, 0))];
export const drum = (): Part[] => [prism(14, 0.2, 0.24, "cloth-red"), prism(14, 0.21, 0.035, "horn-gold"), move(prism(14, 0.21, 0.035, "horn-gold"), 0, 0.21, 0), move(prism(14, 0.18, 0.02, "cream"), 0, 0.235, 0), beam([-0.1, 0.27, 0.12], [0.16, 0.3, -0.06], 0.022, "sal"), beam([0.1, 0.27, 0.14], [-0.14, 0.3, -0.04], 0.022, "sal")];
export const ruby = (): Part[] => [move(lathe([[0, 0], [0.17, 0.17], [0.17, 0.2], [0.1, 0.27]], 8, "ruby"), 0, 0, 0)];
export const featherOf = (): Part[] => standing([move(turnZ(block(0.014, 0.5, 0.014, "white", 0, 0, 0, 0), -0.5), 0, 0, 0), move(turnZ(hull([[0, 0.1, 0], [-0.08, 0.2, 0], [-0.075, 0.4, 0], [0, 0.52, 0], [0.075, 0.4, 0], [0.08, 0.2, 0], [0, 0.3, 0.012]], "mane-blue"), -0.5), 0, 0, 0)]);
export const sheriffStar = (): Part[] => [...star(0.24, "horn-gold"), ...around(5, 0.23, () => move(dome(0.03, 0.03, "cheese-dark", 7, 2), 0, 0, 0))];
export const sword = (): Part[] => standing([move(turnZ(hull([[-0.03, 0.12, 0], [0.03, 0.12, 0], [-0.03, 0.48, 0], [0.03, 0.48, 0], [0, 0.56, 0], [0, 0.12, 0.015], [0, 0.12, -0.015], [0, 0.48, 0.015], [0, 0.48, -0.015]], "steel"), 0.6), 0, 0, 0), move(turnZ(block(0.2, 0.035, 0.05, "horn-gold", 0, 0.1, 0, 0.01), 0.6), 0, 0, 0), move(turnZ(block(0.035, 0.11, 0.035, "lilac-dark", 0, 0, 0, 0.008), 0.6), 0, 0, 0)]);
export const stick = (): Part[] => standing([beam([-0.24, 0.03, 0.05], [0.24, 0.05, -0.05], 0.05, "bark"), beam([0.05, 0.045, 0], [0.12, 0.06, 0.12], 0.03, "bark"), block(0.07, 0.012, 0.05, "leaf-light", 0.13, 0.07, 0.14, 0.004)]);
export const bow = (): Part[] => { const pts = Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * Math.PI) * 0.15, i * 0.09, 0] as const); return standing([...pts.slice(0, 6).map((p, i) => beam(p, pts[i + 1], 0.03, "sal")), beam(pts[0], pts[6], 0.008, "white"), beam([-0.12, 0.27, 0], [0.24, 0.27, 0], 0.014, "straw"), move(turnZ(prism(4, 0.025, 0.06, "steel", 0), -Math.PI / 2), 0.24, 0.27, 0)]); };

/** The spells' pictures: a little sun, a flame, a flake of ice. */
export const light = (): Part[] => standing([move(lathe([[0, 0], [0.1, 0.04], [0.14, 0.14], [0.1, 0.24], [0, 0.28]], 10, "flame"), 0, 0.12, 0), ...Array.from({ length: 8 }, (_, i) => move(turnZ(move(prism(4, 0.035, 0.11, "horn-gold", 0), 0, 0.17, 0), (i * Math.PI) / 4), 0, 0.26, 0))]);
export const fire = (): Part[] => [lathe([[0.08, 0], [0.18, 0.1], [0.15, 0.22], [0.06, 0.38], [0, 0.46]], 9, "fire"), move(lathe([[0.05, 0], [0.11, 0.07], [0.08, 0.16], [0, 0.28]], 8, "flame"), 0, 0.01, 0.09)];
export const flake = (): Part[] => [0, 1, 2].flatMap((i) => { const a = (i * Math.PI) / 3; const c = Math.cos(a) * 0.24, s = Math.sin(a) * 0.24; return [beam([-c, 0.28 - s, 0], [c, 0.28 + s, 0], 0.045, "ice"), ...[-1, 1].flatMap((d) => [-0.6, 0.6].map((t) => beam([d * c * 0.6, 0.28 + d * s * 0.6, 0], [d * c * 0.6 + d * Math.cos(a + t) * 0.09, 0.28 + d * s * 0.6 + d * Math.sin(a + t) * 0.09, 0], 0.03, "wisp-blue")))]; });
