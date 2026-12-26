// Capharnaüm (pure): the troll's bridge, the walls and gate, crooked houses,
// the bazaar, the alleys' shops, the circus and the cathedral with its
// graveyard; then the mountain: crags, caves with their iron gates, the
// great dragon's hoard, the temple stairs with their bells, and the
// phoenix's temple. And the things found and given there. Doors towards +z.
import { around, beam, block, bounds, dome, gable, hipRoof, hull, lathe, move, prism, standing, turnX, turnY, turnZ, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { sideWindow, window } from "./buildings.ts";
import { pebbles, plain, slab, through } from "./ground.ts";
import { star } from "./gallia.ts";
import { key } from "./quebec.ts";

/** +parts+, lifted if a leaning leg reaches under the ground. */
const settled = (parts: Part[]): Part[] => {
  const low = Math.min(0, bounds(parts)[0][1]);
  return parts.map((p) => move(p, 0, -low, 0));
};

const stones = (at: readonly (readonly [number, number])[], colour: Colour): Part[] => at.map(([x, z], i) => block(0.13, 0.02, 0.1, colour, x, -0.012 + (i % 2) * 0.002, z, 0.006));

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/cobble": () => plain("cobble", ...stones([[-0.28, 0.24], [0.02, 0.3], [0.29, 0.18], [-0.14, 0.02], [0.18, -0.06], [-0.3, -0.24], [0.04, -0.3], [0.31, -0.28]], "cobble-dark")),
  "ground/plaza": () => plain("plaza", ...stones([[-0.24, 0.24], [0.24, -0.24]], "cobble")),
  "ground/boards": () => ({ body: [slab("sal-light"), ...[-0.25, 0.25].map((z) => through(block(1, 0.002, 0.02, "sal", 0, 0, z, 0)))], scatter: [] }),
  "ground/sawdust": () => plain("sawdust", ...pebbles([[-0.3, 0.1], [0.2, 0.3], [0.1, -0.28], [-0.1, -0.1]], ["cream", "straw-dark"])),
  "ground/river": () => plain("river", ...([[-0.2, 0.2], [0.25, -0.05], [-0.1, -0.28]] as const).map(([x, z]) => block(0.16, 0.012, 0.025, "white", x, -0.008, z, 0.004))),
  "ground/crag": () => plain("crag", ...pebbles([[-0.26, 0.24], [0.24, 0.1], [0.02, -0.3]], ["crag-dark", "stone-light"])),
  "ground/cave": () => plain("cave", ...pebbles([[-0.24, 0.2], [0.28, -0.12], [-0.05, -0.3]], ["cave-light", "crag-dark"])),
  "ground/lava": () => plain("lava-dark", ...pebbles([[-0.25, 0.22], [0.2, 0.26], [0.1, -0.2], [-0.28, -0.18]], ["ember", "flame"])),
  "ground/marble": () => plain("marble", ...stones([[0.24, 0.24], [-0.24, -0.24]], "marble-shade")),
};

// The bridge and the walls.

/** A rail along the bridge, on its +z side (turned round for the other). */
export const bridgeRail = (): Part[] => [through(block(1, 0.06, 0.08, "stone-light", 0, 0.42, 0.4, 0)), ...[-0.35, 0, 0.35].map((x) => block(0.1, 0.44, 0.1, "stone", x, 0, 0.4, 0.015)), through(block(1, 0.1, 0.2, "stone", 0, 0, 0.4, 0))];

/** The troll's kettle, always on. */
export const kettle = (): Part[] => settled([...around(3, 0.2, () => move(turnX(prism(5, 0.02, 0.6, "timber"), -0.33), 0, 0, 0)), move(lathe([[0.05, 0], [0.16, 0.06], [0.17, 0.16], [0.12, 0.22]], 10, "steel-dark"), 0, 0.16, 0), move(dome(0.1, 0.03, "carrot", 9, 2), 0, 0.37, 0), ...[-0.08, 0.03, 0.09].map((x, i) => move(prism(5, 0.05, 0.13, i % 2 ? "ember" : "flame", 0), x, 0, i * 0.04 - 0.04))]);

/** One cell of the city's wall, patched with whatever was to hand. */
export const cityWall = (): Part[] => [through(block(1, 1.2, 0.6, "house-honey", 0, 0, 0, 0)), through(block(1, 0.1, 0.7, "roof-plum", 0, 1.2, 0, 0)), ...[-0.25, 0.25].map((x) => block(0.26, 0.24, 0.66, "house-honey", x, 1.3, 0, 0.03)),
  block(0.3, 0.16, 0.03, "house-rose", -0.2, 0.7, 0.3, 0.01), block(0.22, 0.14, 0.03, "house-teal", 0.24, 0.25, 0.3, 0.01), block(0.26, 0.12, 0.03, "stone-light", 0.1, 0.95, 0.3, 0.01), block(0.2, 0.12, 0.03, "house-rose", -0.3, 0.12, 0.3, 0.01)];

/** The gate, over the road (which runs along x): two towers, an arch and too many flags. */
export const cityGate = (): Part[] => [
  ...[-1, 1].flatMap((s) => [move(prism(10, 0.46, 1.9, "house-rose", 0.4), 0, 0, s * 1.05), move(prism(10, 0.56, 0.7, "roof-blue", 0), 0, 1.9, s * 1.05), move(prism(4, 0.015, 0.4, "timber"), 0, 2.55, s * 1.05), move(turnY(hull([[0, 0, 0], [0, 0.18, 0], [0.3, 0.09, 0], [0, 0.09, 0.01]], s > 0 ? "flag-red" : "horn-gold"), s), 0, 2.74, s * 1.05)]),
  block(0.5, 0.4, 1.5, "house-honey", 0, 1.3, 0, 0.03), block(0.6, 0.08, 1.6, "roof-plum", 0, 1.7, 0, 0.02),
  ...[-0.45, -0.15, 0.15, 0.45].map((z, i) => move(prism(3, 0.08, 0.16, (["mane-pink", "wisp-blue", "flame", "carrot-top"] as Colour[])[i], 0.001), -0.28, 1.14, z)),
];

// Houses.

/** A tall, crooked town house, 3 × 2 cells (half a cell towards +z): each floor sticks out further than the one below. */
function crooked(wall: Colour, upper: Colour, roof: Colour, lean: number, extras: Part[] = []): Part[] {
  const z = 0.5, front = z + 0.8;
  return [
    block(2.5, 0.75, 1.6, wall, 0, 0, z, 0.04), move(turnZ(block(2.7, 0.7, 1.75, upper, 0, 0, 0, 0.04), lean), 0, 0.75, z), move(turnZ(gable(2.9, 2.0, 0.85, roof), lean), -lean * 1.4, 1.42, z),
    block(2.6, 0.07, 1.7, "sal", 0, 0.72, z, 0.01), block(0.18, 0.6, 0.18, "brick", 0.8, 1.75, z - 0.3, 0.02),
    block(0.46, 0.6, 0.05, "sal", -0.55, 0.02, front, 0.015), block(0.05, 0.05, 0.04, "horn-gold", -0.4, 0.3, front + 0.03, 0.01),
    ...window(0.4, 0.26, front, 0.5, 0.28, "sal"), ...[-0.75, 0.05, 0.8].flatMap((x) => window(x, 0.95, front + 0.09, 0.26, 0.3, "white")),
    ...[-0.75, 0.8].map((x, i) => block(0.34, 0.07, 0.1, i ? "mane-pink" : "carrot-top", x, 0.86, front + 0.14, 0.02)), ...sideWindow(1.27, 0.3, z, 0.24, 0.28, "sal"), ...sideWindow(-1.27, 0.3, z, 0.24, 0.28, "sal"),
    ...extras,
  ];
}
export const houseRose = (): Part[] => crooked("house-rose", "cream", "roof-plum", 0.05);
export const houseHoney = (): Part[] => crooked("house-honey", "house-teal", "tile-red", -0.05);
export const houseTeal = (): Part[] => crooked("house-teal", "house-honey", "roof-blue", 0.04);

/** A hanging sign: a board on an arm, over a door. */
const hanging = (x: number, y: number, z: number, board: Colour, picture: Part[]): Part[] => [beam([x, y + 0.3, z], [x, y + 0.3, z + 0.42], 0.03, "timber"), block(0.04, 0.3, 0.34, board, x, y - 0.03, z + 0.26, 0.01), ...picture.map((p) => move(p, x, y, z + 0.26))];

/** Madame Aubergine's hotel: an enormous aubergine with windows, 3 × 2 cells. */
export const hotel = (): Part[] => [
  move(lathe([[0.95, 0], [1.15, 0.3], [1.1, 0.9], [0.8, 1.5], [0.6, 1.9], [0, 2.1]], 14, "aubergine"), 0, 0, 0.35), ...around(6, 0.2, () => move(turnX(hull([[-0.16, 0, 0], [0.16, 0, 0], [0, 0, 0.62], [0, 0.06, 0.2]], "carrot-top"), 0.75), 0, 2.08, 0)).map((p) => move(p, 0, 0, 0.35)), move(turnZ(prism(7, 0.08, 0.35, "leaf"), 0.2), 0, 2.05, 0.35),
  block(0.62, 0.66, 0.3, "aubergine", 0, 0, 1.32, 0.05), block(0.42, 0.52, 0.06, "horn-gold", 0, 0.02, 1.46, 0.02), block(0.05, 0.05, 0.05, "timber", 0.12, 0.26, 1.5, 0.01),
  ...[[-0.6, 0.55, 1.2], [0.6, 0.55, 1.2], [-0.5, 1.05, 1.18], [0, 1.05, 1.36], [0.5, 1.05, 1.18], [0, 1.5, 1.12]].flatMap(([x, y, z]) => window(x, y, z, 0.2, 0.24, "horn-gold")),
];

/** Enclume's smithy, 3 × 2 cells: open at the front, with the forge glowing inside. */
export const smithy = (): Part[] => [
  block(2.5, 1.0, 0.16, "stone", 0, 0, -0.25, 0.03), ...[-1.17, 1.17].map((x) => block(0.16, 1.0, 1.5, "stone", x, 0, 0.45, 0.03)), block(0.8, 1.0, 0.16, "stone", -0.85, 0, 1.2, 0.03),
  move(gable(2.9, 2.0, 0.7, "slate"), 0, 1.0, 0.5), block(0.5, 1.4, 0.45, "brick", 0.8, 0.6, 0.0, 0.03),
  block(0.7, 0.42, 0.5, "brick", 0.7, 0, 0.1, 0.03), block(0.5, 0.05, 0.34, "ember", 0.7, 0.42, 0.12, 0.02), ...[-0.1, 0.05, 0.14].map((x) => move(prism(5, 0.06, 0.18, "flame", 0), 0.7 + x, 0.45, 0.12)),
  ...[0.4, 0.65].map((y) => beam([-1.0, y, 1.3], [-0.6, y, 1.3], 0.03, "steel-dark")),
];

export const anvil = (): Part[] => [prism(9, 0.2, 0.26, "bark"), block(0.18, 0.12, 0.16, "steel-dark", 0, 0.26, 0, 0.02), block(0.42, 0.1, 0.2, "steel-dark", 0, 0.38, 0, 0.02), move(turnZ(prism(6, 0.09, 0.18, "steel-dark", 0.01), Math.PI / 2), -0.2, 0.43, 0), move(turnY(block(0.08, 0.07, 0.14, "steel", 0, 0.48, 0, 0.01), 0.5), 0.05, 0, 0), beam([0.05, 0.52, 0], [0.32, 0.56, 0.2], 0.025, "sal")];

/** Madame Bric's shop of magic odds and ends, 3 × 2 cells: narrow, dark, and leaning the wrong way. */
export const bricABrac = (): Part[] => crooked("cave-light", "aubergine", "shadow-1", -0.12, [
  ...hanging(-1.0, 1.0, 1.3, "horn-gold", [move(turnY(turnX(prism(10, 0.1, 0.02, "shadow-1"), Math.PI / 2), Math.PI / 2), 0.02, 0.12, 0)]),
  ...([["wisp-blue", 0.18], ["goblin-green", 0.34], ["mane-pink", 0.5], ["flame", 0.62]] as [Colour, number][]).map(([c, x]) => move(lathe([[0.05, 0], [0.06, 0.07], [0.025, 0.11], [0.03, 0.15]], 8, c), x, 0.26, 1.35)),
  move(dome(0.16, 0.2, "wisp-pale", 10, 4), 1.0, 0.0, 1.55),
]);

/** Au Ver-Livre, 3 × 2 cells: a shop made of three enormous books. */
export const verLivre = (): Part[] => {
  const book = (y: number, h: number, w: number, cover: Colour, turn: number): Part[] => [block(w, h, 1.7, cover, 0, 0, 0, 0.03), block(w - 0.1, h - 0.14, 1.72, "cream", 0.07, 0.07, 0, 0.01)].map((p) => move(turnY(p, turn), 0, y, 0.45));
  return [...book(0, 0.82, 2.5, "cloth-red", 0), ...book(0.82, 0.5, 2.3, "shop-green", 0.07), ...book(1.32, 0.4, 2.1, "deep-blue", -0.08),
    block(0.5, 0.62, 0.08, "sal", -0.5, 0.02, 1.32, 0.02), block(0.05, 0.05, 0.05, "horn-gold", -0.34, 0.32, 1.38, 0.01), ...window(0.4, 0.24, 1.32, 0.56, 0.34, "horn-gold"), ...[-0.18, -0.06, 0.06, 0.18].map((x, i) => block(0.09, 0.2 + (i % 2) * 0.05, 0.02, (["ruby", "wisp-blue", "horn-gold", "carrot-top"] as Colour[])[i], 0.4 + x, 0.25, 1.35, 0.004)), move(turnX(block(0.22, 0.7, 0.02, "ruby", 0, -0.35, 0, 0.004), -0.05), 0.7, 1.32, 1.34)];
};

/** Le Tome de Chèvre, 3 × 2 cells: a bookshop under a round of goat's cheese. */
export const tomeDeChevre = (): Part[] => [
  block(2.4, 0.95, 1.5, "whitewash", 0, 0, 0.5, 0.05), move(prism(18, 1.45, 0.42, "cream"), 0, 0.95, 0.5), move(prism(18, 1.38, 0.05, "white"), 0, 1.37, 0.5), move(turnY(hull([[0, 1.36, 0], [0.55, 1.36, 1.3], [-0.05, 1.36, 1.41], [0, 0.95, 0], [0.55, 0.95, 1.3], [-0.05, 0.95, 1.41]].map(([x, y, z]) => [x * 1.02, y + 0.07, z * 1.02] as const), "cheese"), 0.6), 0, 0, 0.5),
  block(0.46, 0.62, 0.06, "roof-blue", 0, 0.02, 1.26, 0.02), block(0.05, 0.05, 0.05, "horn-gold", 0.14, 0.3, 1.3, 0.01), ...[-0.75, 0.75].flatMap((x) => window(x, 0.3, 1.25, 0.46, 0.4, "roof-blue")),
  ...[-1, 1].map((s) => move(turnZ(turnX(lathe([[0.09, 0], [0.07, 0.25], [0.03, 0.5], [0, 0.6]], 7, "horn"), -0.5), s * -0.5), s * 0.35, 1.4, 0.5)),
];

/** Monsieur Gratin's restaurant, 3 × 2 cells: a copper dish with a golden crust for a roof. */
export const gratin = (): Part[] => [
  block(2.4, 0.9, 1.5, "wall-cream", 0, 0, 0.5, 0.04), move(prism(18, 1.4, 0.34, "bronze", 1.55), 0, 0.9, 0.5), move(dome(1.42, 0.32, "crust", 14, 4), 0, 1.2, 0.5), ...[[0.5, 0.2], [-0.5, 0.4], [0.1, -0.5], [-0.3, -0.2], [0.3, 0.8]].map(([x, z]) => move(dome(0.13, 0.09, "cheese", 7, 2), x, 1.45, 0.5 + z * 0.8)),
  block(0.5, 0.62, 0.06, "awning", 0, 0.02, 1.26, 0.02), ...[-0.75, 0.75].flatMap((x) => window(x, 0.3, 1.25, 0.46, 0.4, "awning")), ...[-1, 1].map((s) => beam([s * 1.5, 1.05, 0.5], [s * 1.8, 1.15, 0.5], 0.09, "bronze")),
];

/** Someone's terrace: a round table for two, with something steaming. */
export const terrace = (): Part[] => [prism(6, 0.03, 0.42, "timber"), move(prism(12, 0.28, 0.03, "cloth-red"), 0, 0.42, 0), move(prism(10, 0.09, 0.02, "white"), 0.08, 0.45, 0.04), move(dome(0.06, 0.05, "crust", 7, 2), 0.08, 0.47, 0.04), ...[-1, 1].flatMap((s) => [move(prism(8, 0.12, 0.04, "sal-light"), s * 0.36, 0.22, 0), ...[-0.07, 0.07].map((x) => block(0.025, 0.22, 0.16, "timber", s * 0.36 + x, 0, 0, 0.005))])];

/** Suzette's crêpe stand. */
export const crepeStand = (): Part[] => [block(0.8, 0.42, 0.46, "roof-blue", 0, 0, 0, 0.03), block(0.86, 0.04, 0.52, "white", 0, 0.42, 0, 0.01), move(prism(12, 0.17, 0.03, "timber"), -0.15, 0.46, 0), move(prism(12, 0.14, 0.012, "crust"), -0.15, 0.49, 0), ...[0, 1, 2, 3].map((i) => move(prism(12, 0.1, 0.014, i % 2 ? "cheese" : "crust"), 0.24, 0.46 + i * 0.016, 0)), ...awning("roof-blue")];

const awning = (stripe: Colour): Part[] => [...[-0.4, 0.4].flatMap((x) => [-0.22, 0.24].map((z) => block(0.035, 1.0, 0.035, "sal", x, 0, z, 0.005))), ...Array.from({ length: 6 }, (_, i) => hull([[-0.5 + i / 6, 1.12, -0.3], [-0.5 + (i + 1) / 6, 1.12, -0.3], [-0.5 + i / 6, 0.92, 0.44], [-0.5 + (i + 1) / 6, 0.92, 0.44], [-0.5 + i / 6, 1.08, -0.3], [-0.5 + (i + 1) / 6, 0.88, 0.44]], i % 2 ? "white" : stripe))];
const stall = (stripe: Colour, goods: Part[]): Part[] => [block(0.84, 0.36, 0.46, "sal-light", 0, 0, 0, 0.02), ...goods.map((p) => move(p, 0, 0.36, 0)), ...awning(stripe)];
const heap = (colours: readonly Colour[], r = 0.055): Part[] => Array.from({ length: 15 }, (_, i) => move(dome(r, r * 1.5, colours[Math.floor((i % 5) / 2) % colours.length], 7, 2), -0.32 + (i % 5) * 0.16, (i % 3) * 0.01, -0.14 + Math.floor(i / 5) * 0.14));
export const stallFruit = (): Part[] => stall("cloth-red", heap(["persimmon", "ruby", "leaf-light"]));
export const stallCloth = (): Part[] => stall("lilac-dark", (["mane-pink", "wisp-blue", "horn-gold", "carrot-top", "lilac"] as Colour[]).flatMap((c, i) => [move(turnX(prism(9, 0.06, 0.36, c), Math.PI / 2), -0.32 + i * 0.16, 0.06, -0.18), move(turnX(prism(9, 0.062, 0.03, "white"), Math.PI / 2), -0.32 + i * 0.16, 0.06, 0.1)]));
export const stallFish = (): Part[] => stall("shop-stripe", [block(0.78, 0.04, 0.4, "ice", 0, 0, 0, 0.01), ...[-0.26, 0, 0.26].map((x, i) => move(turnY(hull([[0, 0.02, -0.16], [0.05, 0.03, 0], [-0.05, 0.03, 0], [0, 0.07, 0], [0, 0.02, 0.1], [0.05, 0.03, 0.17], [-0.05, 0.03, 0.17]], i === 1 ? "carrot" : "mane-blue"), 0.3 * (i - 1)), x, 0.04, 0))]);
export const stallCheese = (): Part[] => stall("horn-gold", [...[-0.26, 0.02].flatMap((x, i) => [move(prism(12, 0.12, 0.09, i ? "cheese" : "cream"), x, 0, 0), move(prism(12, 0.1, 0.06, "cheese-dark"), x, 0.09, 0)]), hull([[0.2, 0, -0.12], [0.36, 0, -0.02], [0.22, 0, 0.14], [0.2, 0.12, -0.12], [0.36, 0.12, -0.02], [0.22, 0.12, 0.14]], "cheese")]);

export const crates = (): Part[] => [block(0.42, 0.36, 0.42, "sal-light", -0.18, 0, 0.05, 0.015), move(turnY(block(0.36, 0.3, 0.36, "pine-wood", 0, 0, 0, 0.015), 0.4), 0.2, 0, -0.12), move(turnY(block(0.3, 0.26, 0.3, "sal", 0, 0, 0, 0.015), -0.3), -0.12, 0.36, 0.02), move(lathe([[0.13, 0], [0.16, 0.14], [0.13, 0.3]], 9, "bark"), 0.24, 0, 0.26)];
export const streetLamp = (): Part[] => [prism(8, 0.09, 0.08, "timber"), prism(6, 0.03, 1.2, "timber"), beam([0, 1.18, 0], [0.18, 1.24, 0], 0.03, "timber"), move(lathe([[0.03, 0], [0.09, 0.05], [0.09, 0.17], [0.02, 0.24]], 6, "window-warm"), 0.18, 1.0, 0)];

/** Washing hung across an alley, high enough to walk under. */
export const laundry = (): Part[] => [...[-0.47, 0.47].map((x) => block(0.05, 1.3, 0.05, "sal", x, 0, 0, 0.01)), beam([-0.47, 1.25, 0], [0.47, 1.25, 0], 0.012, "white"), ...([["mane-pink", 0.2, 0.26], ["white", 0.16, 0.32], ["wisp-blue", 0.18, 0.22], ["horn-gold", 0.08, 0.18]] as [Colour, number, number][]).map(([c, w, h], i) => block(w, h, 0.012, c, -0.32 + i * 0.22, 1.24 - h, 0, 0.004))];

/** A flight of steps in the street, climbing to -z; you walk over it. */
export const stairs = (): Part[] => [0, 1, 2, 3].map((i) => through(block(1, 0.035 * (i + 1), 0.25, i % 2 ? "stone-light" : "plaza", 0, 0, 0.375 - i * 0.25, 0)));

/** The stage where one reads to the crowd: a barrel to stand by and an open book on a stand. */
export const stage = (): Part[] => [block(0.9, 0.12, 0.8, "sal-light", 0, 0, 0, 0.02), prism(6, 0.03, 0.6, "timber"), move(prism(8, 0.14, 0.04, "timber"), 0, 0.12, 0), ...openBook(0.62, "ruby"), ...[-0.4, 0.4].map((x) => move(prism(5, 0.03, 0.16, "flame", 0.005), x, 0.12, 0.3))];
const openBook = (y: number, cover: Colour): Part[] => [-1, 1].flatMap((s) => [turnZ(block(0.24, 0.02, 0.32, cover, s * 0.12, 0, 0, 0.004), s * 0.18), turnZ(block(0.21, 0.035, 0.28, "cream", s * 0.115, 0.018, 0, 0.006), s * 0.18)].map((p) => move(turnX(p, 0.35), 0, y, 0)));

/** The goat's story, open on a stand with a ribbon. */
export const storyBook = (): Part[] => [prism(8, 0.17, 0.05, "sal"), prism(6, 0.035, 0.62, "sal"), block(0.44, 0.04, 0.3, "sal", 0, 0.58, 0, 0.01), ...openBook(0.68, "roof-blue"), move(turnX(block(0.05, 0.3, 0.012, "ruby", 0, -0.3, 0, 0.002), -0.1), 0.02, 0.7, 0.2)];

/** A painter's easel with a blank sheet, and crayons. */
export const easel = (): Part[] => settled([...[-0.24, 0.24].map((x) => beam([x, 0, 0.16], [x * 0.3, 1.05, -0.05], 0.035, "sal-light")), beam([0, 0, -0.34], [0, 1.0, -0.06], 0.035, "sal-light"), move(turnX(block(0.62, 0.5, 0.025, "white", 0, 0, 0, 0.004), -0.18), 0, 0.42, 0.12), block(0.6, 0.03, 0.09, "sal", 0, 0.38, 0.14, 0.008), ...(["ruby", "deep-blue", "horn-gold", "carrot-top"] as Colour[]).map((c, i) => move(turnZ(prism(5, 0.014, 0.12, c), Math.PI / 2), -0.08 + i * 0.12, 0.425, 0.16))]);

/** A board of framed pictures: what visitors drew. */
export const gallery = (): Part[] => [...[-0.44, 0.44].map((x) => block(0.06, 1.15, 0.06, "sal", x, 0, 0, 0.01)), block(0.94, 0.8, 0.05, "roof-blue", 0, 0.32, 0, 0.01), ...([[-0.27, 0.78, "wisp-pale", "horn-gold"], [0.04, 0.8, "dusk-blue", "white"], [0.31, 0.76, "cream", "ruby"], [-0.22, 0.42, "blossom", "aubergine"], [0.2, 0.4, "mint", "white"]] as [number, number, Colour, Colour][]).flatMap(([x, y, paper, dot]) => [block(0.24, 0.24, 0.02, "horn-gold", x, y, 0.03, 0.004), block(0.2, 0.2, 0.02, paper, x, y + 0.02, 0.036, 0.002), block(0.08, 0.07, 0.01, dot, x, y + 0.07, 0.05, 0.004)])];

// The circus.

/** Tohu-Bohu, the big top, 5 × 4 cells (half a cell towards +z): striped, patched, and slightly inside out. */
export const bigTop = (): Part[] => {
  const n = 16, at = (i: number, r: number, y: number) => [Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r * 0.82 + 0.5] as const;
  return [...Array.from({ length: n }, (_, i) => { const c: Colour = i % 2 ? "white" : "cloth-red"; return [hull([at(i, 2.2, 0), at(i + 1, 2.2, 0), at(i, 2.2, 1.0), at(i + 1, 2.2, 1.0), at(i, 1.9, 0), at(i + 1, 1.9, 1)], c), hull([at(i, 2.4, 0.98), at(i + 1, 2.4, 0.98), [0, 2.5, 0.5], at(i, 1.8, 0.98), at(i + 1, 1.8, 0.98)], c)]; }).flat(),
    block(0.95, 0.85, 0.14, "timber", 0, 0, 2.24, 0.02), ...[-1, 1].map((s) => hull([[s * 0.5, 0, 2.36], [s * 0.18, 0, 2.36], [s * 0.5, 0.85, 2.36], [0, 0.85, 2.36], [s * 0.5, 0.4, 2.42]], "horn-gold")), move(prism(5, 0.02, 0.45, "timber"), 0, 2.45, 0.5), hull([[0, 2.68, 0.5], [0, 2.9, 0.5], [0.4, 2.79, 0.5], [0, 2.79, 0.52]], "horn-gold")];
};
export const cannon = (): Part[] => [move(turnX(lathe([[0.1, 0], [0.16, 0.08], [0.13, 0.5], [0.16, 0.62], [0.12, 0.62]], 10, "cloth-red"), 0.9), 0, 0.22, -0.18), ...[-0.17, 0.17].map((x) => move(turnZ(prism(10, 0.18, 0.05, "horn-gold"), Math.PI / 2), x + 0.025, 0.18, 0)), ...star(0.09, "horn-gold").map((p) => move(turnX(p, 0.9), 0, 0.42, 0.1))];
export const circusBall = (): Part[] => [move(lathe([[0, 0], [0.18, 0.05], [0.28, 0.2], [0.29, 0.3]], 12, "wisp-blue"), 0, 0, 0), move(lathe([[0.29, 0], [0.28, 0.1], [0.18, 0.25], [0, 0.3]], 12, "horn-gold"), 0, 0.3, 0), move(prism(12, 0.3, 0.05, "white"), 0, 0.275, 0)];

// The cathedral and its graveyard.

/** The cathedral, 5 × 4 cells (half a cell towards +z): two towers that don't match, a rose window, gargoyles. */
export const cathedral = (): Part[] => {
  const front = 2.0;
  return [block(2.6, 1.9, 3.4, "marble-shade", 0, 0, 0.3, 0.04), move(turnY(gable(3.6, 2.8, 1.1, "slate"), Math.PI / 2), 0, 1.9, 0.3),
    ...[-1, 1].flatMap((s) => { const h = s > 0 ? 3.1 : 2.6; return [block(0.95, h, 0.95, "marble-shade", s * 1.55, 0, 1.65, 0.04), move(hipRoof(1.05, 1.05, s > 0 ? 1.4 : 0.9, "slate"), s * 1.55, h, 1.65), ...window(s * 1.55, 1.2, front + 0.13, 0.2, 0.6, "stone"), ...window(s * 1.55, 2.0, front + 0.13, 0.2, 0.36, "stone"), beam([s * 2.02, h - 0.3, 1.9], [s * 2.35, h - 0.2, 2.15], 0.12, "stone")]; }),
    ...[-1, 1].flatMap((s) => [0.6, -0.4, -1.2].map((z) => hull([[s * 1.3, 0, z], [s * 1.85, 0, z], [s * 1.3, 1.6, z], [s * 1.3, 0, z + 0.14], [s * 1.85, 0, z + 0.14], [s * 1.3, 1.6, z + 0.14]], "stone-light"))),
    move(turnX(prism(16, 0.44, 0.1, "stone"), Math.PI / 2), 0, 1.55, 1.98), move(turnX(prism(16, 0.37, 0.12, "dusk-blue"), Math.PI / 2), 0, 1.55, 1.98), ...Array.from({ length: 8 }, (_, i) => move(turnX(prism(6, 0.07, 0.03, (["ruby", "flame"] as Colour[])[i % 2]), Math.PI / 2), Math.sin((i * Math.PI) / 4) * 0.24, 1.55 + Math.cos((i * Math.PI) / 4) * 0.24, 2.09)),
    block(0.86, 0.95, 0.1, "stone", 0, 0, 1.98, 0.05), block(0.62, 0.78, 0.12, "bark", 0, 0, 2.0, 0.03), block(0.02, 0.78, 0.14, "timber", 0, 0, 2.0, 0), block(1.4, 0.08, 0.5, "stone-light", 0, 0, 2.2, 0.01)];
};
export const tombstone = (): Part[] => [block(0.5, 0.05, 0.7, "moss", 0, 0, 0.08, 0.02), move(turnZ(block(0.4, 0.46, 0.1, "stone-light", 0, 0, 0, 0.03), 0.06), 0, 0.03, -0.24), move(turnZ(turnX(prism(12, 0.2, 0.1, "stone-light"), Math.PI / 2), 0.06), -0.03, 0.49, -0.29), block(0.2, 0.025, 0.02, "stone", 0, 0.36, -0.18, 0), block(0.24, 0.025, 0.02, "stone", 0, 0.28, -0.18, 0), move(dome(0.04, 0.05, "mane-pink", 6, 2), 0.12, 0.05, 0.2)];
export const tombCross = (): Part[] => [block(0.5, 0.05, 0.7, "moss-dark", 0, 0, 0.08, 0.02), ...[block(0.09, 0.62, 0.09, "stone", 0, 0, 0, 0.015), block(0.34, 0.09, 0.09, "stone", 0, 0.36, 0, 0.015)].map((p) => move(turnZ(p, -0.08), 0, 0.03, -0.24)), move(prism(6, 0.04, 0.1, "cream"), -0.12, 0.05, 0.1), move(prism(4, 0.015, 0.05, "flame", 0), -0.12, 0.15, 0.1)];
export const railings = (): Part[] => [through(block(1, 0.04, 0.04, "timber", 0, 0.1, 0, 0)), through(block(1, 0.04, 0.04, "timber", 0, 0.5, 0, 0)), ...[-0.4, -0.2, 0, 0.2, 0.4].flatMap((x) => [block(0.03, 0.6, 0.03, "timber", x, 0, 0, 0), move(prism(4, 0.035, 0.09, "timber", 0), x, 0.6, 0)])];

// The mountain.

const boulderish = (colour: Colour, dark: Colour, h: number): Part[] => [hull([[-0.5, 0, -0.46], [0.46, 0, -0.5], [0.5, 0, 0.42], [-0.42, 0, 0.5], [-0.38, h * 0.7, -0.3], [0.3, h * 0.85, -0.36], [0.34, h * 0.6, 0.3], [-0.24, h * 0.75, 0.32], [0.02, h, -0.04]], colour), hull([[0.1, 0, 0.52], [0.46, 0, 0.36], [0.3, h * 0.35, 0.3], [0.12, h * 0.3, 0.42], [0.26, 0, 0.2]], dark)];
export const crag = (): Part[] => boulderish("crag", "crag-dark", 1.15);
export const snowCrag = (): Part[] => [...boulderish("crag", "crag-dark", 1.5), hull([[-0.24, 1.08, -0.2], [0.22, 1.2, -0.24], [0.22, 1.0, 0.16], [-0.16, 1.08, 0.18], [0.02, 1.54, -0.04]], "snow")];
export const caveWall = (): Part[] => boulderish("cave-light", "cave", 1.2);
export const stalagmite = (): Part[] => [move(prism(7, 0.17, 0.8, "cave-light", 0.01), -0.12, 0, -0.05), move(prism(7, 0.13, 0.5, "crag-dark", 0.01), 0.17, 0, 0.1), move(prism(6, 0.09, 0.3, "cave-light", 0.01), 0.02, 0, 0.26)];
export const crystal = (): Part[] => settled([[0, 0, 0, 0.75, 0.12], [0.2, 0.08, -0.4, 0.5, 0.09], [-0.2, 0.02, 0.45, 0.45, 0.08], [0.02, 0.22, 0.1, 0.32, 0.07]].flatMap(([x, z, a, h, r], i) => [move(turnZ(prism(6, r, h, i % 2 ? "wisp-pale" : "wisp-blue", r * 0.8), a), x, 0, z), move(turnZ(move(prism(6, r * 0.8, r * 1.3, i % 2 ? "wisp-pale" : "wisp-blue", 0), 0, h, 0), a), x, 0, z)]));
export const bones = (): Part[] => settled([beam([-0.25, 0.04, 0.1], [0.2, 0.04, -0.05], 0.05, "horn"), beam([-0.1, 0.07, -0.2], [0.05, 0.05, 0.22], 0.045, "cream"), ...[-0.12, 0, 0.12].map((x) => beam([x, 0, -0.34], [x, 0.22, -0.3], 0.03, "horn")), ...[-0.12, 0, 0.12].map((x) => beam([x, 0.21, -0.31], [x, 0.3, -0.16], 0.026, "horn"))]);
export const mouth = (): Part[] => [...[-1, 1].map((s) => hull([[s * 0.5, 0, -0.4], [s * 1.45, 0, -0.5], [s * 1.4, 0, 0.45], [s * 0.5, 0, 0.35], [s * 0.5, 1.2, -0.3], [s * 1.2, 1.3, -0.3], [s * 0.45, 1.1, 0.3]], "crag")), hull([[-1.2, 1.1, -0.45], [1.2, 1.1, -0.45], [-1.0, 1.05, 0.35], [1.0, 1.05, 0.35], [0, 2.1, -0.2], [-0.5, 1.9, -0.3], [0.6, 1.8, -0.3]], "crag-dark"), block(1.0, 1.1, 0.1, "eye", 0, 0, -0.42, 0), ...[-0.3, -0.1, 0.12, 0.32].map((x) => move(prism(5, 0.06, -0.24, "horn", 0), x, 1.08, 0.2)).map((p) => ({ ...p, corners: flipped(p) }))];
const flipped = (p: Part): Part["corners"] => { const out = []; for (let i = 0; i < p.corners.length; i += 3) out.push(p.corners[i], p.corners[i + 2], p.corners[i + 1]); return out; };

/** An iron gate across a tunnel, with a lock like an open mouth. */
export const ironGate = (): Part[] => [...[-0.4, -0.2, 0, 0.2, 0.4].flatMap((x) => [block(0.05, 1.05, 0.05, "timber", x, 0, 0, 0.005), move(prism(4, 0.045, 0.12, "timber", 0), x, 1.05, 0)]), ...[0.2, 0.8].map((y) => through(block(1, 0.06, 0.07, "steel-dark", 0, y, 0, 0))), block(0.24, 0.24, 0.1, "bronze", 0, 0.42, 0, 0.03), block(0.06, 0.1, 0.12, "eye", 0, 0.48, 0, 0.004)];

/** The great dragon's hoard: coins, a chest, and things she's too embarrassed to throw away. */
export const hoard = (): Part[] => [lathe([[0.95, 0], [0.8, 0.14], [0.45, 0.4], [0.12, 0.55], [0, 0.56]], 13, "horn-gold"), ...Array.from({ length: 16 }, (_, i) => move(turnX(prism(8, 0.07, 0.02, i % 3 ? "gold" : "cheese-dark"), 0.5 + (i % 4) * 0.2), Math.sin(i * 2.4) * (0.3 + (i % 5) * 0.13), 0.42 - (i % 5) * 0.08, Math.cos(i * 2.4) * (0.3 + (i % 5) * 0.13))), move(turnY(block(0.5, 0.3, 0.34, "sal", 0, 0, 0, 0.03), 0.4), 0.6, 0.08, 0.5), move(lathe([[0, 0], [0.09, 0.09], [0.09, 0.11], [0.05, 0.15]], 8, "ruby"), -0.4, 0.34, 0.4), move(lathe([[0, 0], [0.07, 0.07], [0.07, 0.09], [0.04, 0.12]], 8, "wisp-blue"), 0.1, 0.5, 0.25), move(lathe([[0.06, 0], [0.02, 0.05], [0.02, 0.12], [0.1, 0.2], [0.11, 0.3]], 9, "steel"), -0.7, 0.05, 0.6)];
export const brazier = (): Part[] => settled([...around(3, 0.13, () => move(turnX(prism(5, 0.025, 0.6, "timber"), 0.12), 0, 0, 0)), move(lathe([[0.06, 0], [0.24, 0.1], [0.26, 0.18]], 10, "bronze"), 0, 0.55, 0), move(lathe([[0.16, 0], [0.18, 0.1], [0.08, 0.3], [0, 0.42]], 8, "ember"), 0, 0.66, 0), move(lathe([[0.09, 0], [0.1, 0.07], [0, 0.26]], 7, "flame"), 0, 0.7, 0.08)]);

// The temple stairs, and the temple.

export const column = (): Part[] => [prism(12, 0.3, 0.1, "marble-shade"), move(prism(10, 0.2, 1.35, "marble", 0.17), 0, 0.1, 0), move(prism(12, 0.27, 0.1, "marble-shade"), 0, 1.45, 0)];
const bell = (badge: Part[]): Part[] => [...[-0.32, 0.32].map((x) => block(0.07, 0.95, 0.07, "marble-shade", x, 0, 0, 0.01)), block(0.78, 0.07, 0.1, "marble-shade", 0, 0.93, 0, 0.01), move(lathe([[0.21, 0], [0.18, 0.05], [0.13, 0.24], [0.07, 0.33], [0, 0.35]], 12, "horn-gold"), 0, 0.5, 0), move(dome(0.045, 0.05, "timber", 7, 2), 0, 0.45, 0), ...badge.map((p) => move(turnX(p, Math.PI / 2), 0, 0.66, 0.2))];
export const bellSun = (): Part[] => bell([prism(12, 0.07, 0.03, "ember"), ...around(8, 0.1, () => block(0.02, 0.02, 0.05, "ember", 0, 0, 0, 0))]);
export const bellMoon = (): Part[] => bell([-3, -2, -1, 0, 1, 2, 3].map((i) => block(0.045, 0.03, 0.05 - Math.abs(i) * 0.008, "deep-blue", -Math.cos(i * 0.42) * 0.08 + 0.02, 0, Math.sin(i * 0.42) * 0.09, 0.004)));
export const bellStar = (): Part[] => bell(star(0.11, "ruby"));

/** A stone door with the sun, the moon and a star carved on it. */
export const stoneDoor = (): Part[] => [through(block(1, 1.35, 0.3, "marble-shade", 0, 0, 0, 0)), block(0.7, 1.15, 0.34, "marble", 0, 0, 0, 0.03), ...([["ember", 0.9], ["deep-blue", 0.6], ["ruby", 0.3]] as [Colour, number][]).map(([c, y]) => move(turnX(prism(10, 0.08, 0.04, c), Math.PI / 2), 0, y, 0.16))];

/** The phoenix's temple, 5 × 3 cells: columns, a pediment, and a nest of fire on top. */
export const temple = (): Part[] => [block(4.8, 0.12, 2.8, "marble-shade", 0, 0, 0, 0.02), block(4.4, 0.1, 2.4, "marble", 0, 0.12, 0, 0.02), ...[-1.9, -0.95, 0.95, 1.9].flatMap((x) => [-0.95, 0.95].map((z) => move(prism(10, 0.17, 1.4, "marble", 0.14), x, 0.22, z))), block(2.4, 1.4, 1.2, "marble-shade", 0, 0.22, -0.2, 0.02), block(0.7, 1.05, 0.1, "ember", 0, 0.22, 0.42, 0.02), block(4.4, 0.18, 2.4, "marble", 0, 1.62, 0, 0.02), move(gable(4.6, 2.6, 0.75, "house-rose"), 0, 1.8, 0),
  move(prism(9, 0.4, 0.2, "bark", 0.55), 0, 2.45, 0), ...around(6, 0.22, (i) => move(prism(5, 0.12, 0.5 + (i % 2) * 0.15, i % 2 ? "flame" : "ember", 0), 0, 2.55, 0)), move(turnX(prism(12, 0.2, 0.05, "horn-gold"), Math.PI / 2), 0, 2.05, 1.32)];
export const cloud = (): Part[] => [[0, 0, 0.42, 0.34], [-0.28, 0.12, 0.28, 0.24], [0.3, 0.1, 0.27, 0.22], [0.1, -0.24, 0.27, 0.26]].map(([x, z, r, h]) => move(dome(r, h, "cloud-white", 10, 3), x, 0, z));

// Things found and given (each its item's picture, too).

export const trollPebble = (): Part[] => [hull([[-0.2, 0, -0.12], [0.18, 0, -0.16], [0.22, 0, 0.1], [-0.14, 0, 0.18], [-0.16, 0.15, -0.06], [0.12, 0.18, -0.08], [0.12, 0.14, 0.08], [-0.08, 0.17, 0.1]], "stone-light"), ...[-0.05, 0.07].map((x) => block(0.035, 0.05, 0.02, "eye", x, 0.09, 0.135, 0.004)), block(0.12, 0.018, 0.02, "eye", 0.01, 0.05, 0.15, 0.003)];
export const passport = (): Part[] => standing([block(0.34, 0.46, 0.05, "aubergine", 0, 0, 0, 0.012), block(0.3, 0.42, 0.055, "cream", 0.025, 0.02, 0, 0.004), block(0.34, 0.46, 0.012, "aubergine", 0, 0, 0.028, 0.004), ...star(0.1, "horn-gold").map((p) => move(turnX(p, Math.PI / 2), 0, 0.27, 0.035)), block(0.2, 0.025, 0.01, "horn-gold", 0, 0.1, 0.035, 0)]);
export const coal = (): Part[] => [[-0.1, 0, 0.17], [0.12, 0.03, 0.14], [0, -0.12, 0.13], [0.01, 0.13, 0.11]].map(([x, z, s], i) => move(turnY(hull([[-s, 0, -s * 0.8], [s, 0, -s], [s * 0.8, 0, s], [-s * 0.7, 0, s * 0.8], [-s * 0.5, s * 1.3, 0], [s * 0.6, s * 1.5, s * 0.2]], i % 2 ? "timber" : "eye"), i), x, 0, z));
export const lantern = (): Part[] => [prism(8, 0.15, 0.05, "timber"), move(prism(8, 0.1, 0.22, "flame"), 0, 0.05, 0), ...around(4, 0.125, () => block(0.02, 0.24, 0.02, "timber", 0, 0.04, 0, 0)), move(prism(8, 0.16, 0.12, "timber", 0.05), 0, 0.27, 0), beam([-0.08, 0.38, 0], [0, 0.5, 0], 0.018, "timber"), beam([0.08, 0.38, 0], [0, 0.5, 0], 0.018, "timber")];
export const cobweb = (): Part[] => standing([...[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 4; return beam([-Math.cos(a) * 0.25, 0.26 - Math.sin(a) * 0.25, 0], [Math.cos(a) * 0.25, 0.26 + Math.sin(a) * 0.25, 0], 0.012, "white"); }), ...[0.1, 0.18, 0.24].flatMap((r) => Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, b = ((i + 1) * Math.PI) / 4; return beam([Math.cos(a) * r, 0.26 + Math.sin(a) * r, 0], [Math.cos(b) * r, 0.26 + Math.sin(b) * r, 0], 0.01, "steel"); })), move(dome(0.04, 0.04, "eye", 7, 2), 0.1, 0.32, 0.01)]);
export const blackFeather = (): Part[] => standing([turnZ(block(0.014, 0.5, 0.014, "crow-grey", 0, 0, 0, 0), 0.4), turnZ(hull([[0, 0.1, 0], [-0.07, 0.2, 0], [-0.065, 0.4, 0], [0, 0.52, 0], [0.065, 0.4, 0], [0.07, 0.2, 0], [0, 0.3, 0.012]], "crow"), 0.4)]);
export const dove = (): Part[] => standing([hull([[-0.2, 0.22, 0], [0.1, 0.18, 0.06], [0.1, 0.18, -0.06], [0.16, 0.3, 0.05], [0.16, 0.3, -0.05], [-0.05, 0.3, 0.05]], "white"), move(dome(0.07, 0.1, "white", 9, 3), 0.18, 0.28, 0), hull([[-0.02, 0.28, 0.03], [0.1, 0.28, 0.03], [-0.12, 0.52, 0.09], [-0.02, 0.5, 0.05], [0.02, 0.3, 0.05]], "feather"), hull([[-0.18, 0.21, 0.03], [-0.18, 0.21, -0.03], [-0.34, 0.18, 0.06], [-0.34, 0.24, -0.06], [-0.2, 0.25, 0]], "feather"), hull([[0.24, 0.32, 0.015], [0.24, 0.32, -0.015], [0.31, 0.31, 0], [0.24, 0.345, 0]], "horn-gold"), block(0.018, 0.018, 0.012, "eye", 0.2, 0.345, 0.055, 0), beam([0.29, 0.31, 0.01], [0.38, 0.24, 0.02], 0.012, "leaf"), ...[0, 1].map((i) => block(0.05, 0.02, 0.012, "leaf-light", 0.33 + i * 0.04, 0.25 - i * 0.02, 0.02, 0.003))]);
export const riddleBook = (): Part[] => standing([block(0.36, 0.46, 0.1, "shop-green", 0, 0, 0, 0.012), block(0.32, 0.42, 0.105, "cream", 0.028, 0.02, 0, 0.004), block(0.36, 0.46, 0.014, "shop-green", 0, 0, 0.05, 0.004), ...[[0, 0.33, 0.12, 0.03], [0.045, 0.28, 0.03, 0.08], [0, 0.23, 0.08, 0.03], [-0.02, 0.18, 0.03, 0.06], [-0.02, 0.11, 0.035, 0.035], [-0.05, 0.31, 0.03, 0.04]].map(([x, y, w, h]) => block(w, h, 0.012, "horn-gold", x, y, 0.058, 0.002))]);
export const goatBell = (): Part[] => [move(lathe([[0.15, 0], [0.13, 0.04], [0.1, 0.18], [0.05, 0.25], [0, 0.26]], 12, "horn-gold"), 0, 0.05, 0), move(dome(0.035, 0.04, "timber", 7, 2), 0, 0.01, 0), beam([-0.05, 0.29, 0], [-0.2, 0.42, 0], 0.035, "roof-blue"), beam([0.05, 0.29, 0], [0.2, 0.42, 0], 0.035, "roof-blue"), beam([-0.2, 0.42, 0], [0.2, 0.42, 0], 0.035, "roof-blue"), beam([-0.05, 0.3, 0], [0.05, 0.3, 0], 0.035, "roof-blue")];
export const redNose = (): Part[] => [move(lathe([[0, 0], [0.13, 0.04], [0.17, 0.15], [0.12, 0.27], [0, 0.31]], 12, "ruby"), 0, 0, 0), move(dome(0.04, 0.03, "white", 7, 2), -0.06, 0.25, 0.06)];
export const skyKey = (): Part[] => [...key("wisp-blue", 1.3), ...star(0.07, "horn-gold").map((p) => move(p, 0, 0.03, -0.1))];
export const firePlume = (): Part[] => standing([turnZ(block(0.016, 0.52, 0.016, "horn-gold", 0, 0, 0, 0), -0.4), turnZ(hull([[0, 0.08, 0], [-0.09, 0.2, 0], [-0.08, 0.42, 0], [0, 0.6, 0], [0.08, 0.42, 0], [0.09, 0.2, 0], [0, 0.3, 0.012]], "ember"), -0.4), turnZ(hull([[0, 0.2, 0.014], [-0.045, 0.3, 0.014], [0, 0.5, 0.014], [0.045, 0.3, 0.014], [0, 0.32, 0.024]], "flame"), -0.4)]);
export const crown = (): Part[] => [prism(12, 0.22, 0.12, "horn-gold", 0.24), move(prism(12, 0.19, 0.125, "cloth-maroon"), 0, 0.002, 0), ...around(6, 0.215, () => move(prism(4, 0.06, 0.16, "horn-gold", 0.004), 0, 0.12, 0)), ...around(6, 0.225, (i) => move(dome(0.03, 0.03, i % 2 ? "ruby" : "wisp-blue", 6, 2), 0, 0.28, 0)), ...around(6, 0.235, (i) => block(0.05, 0.05, 0.02, i % 2 ? "wisp-blue" : "ruby", 0, 0.035, 0, 0.008), 0.52)];
export const longSword = (): Part[] => standing([turnZ(hull([[-0.045, 0.14, 0], [0.045, 0.14, 0], [-0.04, 0.62, 0], [0.04, 0.62, 0], [0, 0.74, 0], [0, 0.14, 0.018], [0, 0.14, -0.018], [0, 0.62, 0.018], [0, 0.62, -0.018]], "roof-silver"), 0.55), turnZ(block(0.3, 0.045, 0.06, "bronze", 0, 0.11, 0, 0.012), 0.55), turnZ(block(0.045, 0.13, 0.045, "cloth-red", 0, -0.02, 0, 0.008), 0.55), turnZ(move(dome(0.04, 0.04, "ruby", 7, 2), 0, -0.05, 0), 0.55)]);

