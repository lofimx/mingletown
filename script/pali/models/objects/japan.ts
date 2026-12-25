// Dhamma Adicca and Mutsuzawa in early winter (pure): dry paddies, dark
// cedars, bamboo and persimmons; cream walls under green metal roofs, tiled
// farmhouses, a shrine gate and a corner konbini in no chain's colours.
// Doors towards +z.
import { around, beam, block, box, dome, gable, hipRoof, hull, lathe, move, prism, scale, turnX, turnY, turnZ, wheel, type Building, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { pebbles, plain, slab, through } from "./ground.ts";
import { building, walkIn, window } from "./buildings.ts";
import { bareTree } from "./quebec.ts";

/** Four rows to a cell, evenly spaced across its edges too. */
const ROWS = [-0.375, -0.125, 0.125, 0.375];

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/lawn-jp": () => plain("lawn-dry", ...[[-0.25, 0.2], [0.28, -0.3], [0.1, 0.3]].map(([x, z]) => move(prism(3, 0.03, 0.05, "straw-dark", 0), x, -0.005, z))),
  // Rice cut to stubble, in rows on dry mud that carry on from cell to cell.
  "ground/paddy": () => [slab("paddy-earth"), ...ROWS.flatMap((z) => ROWS.map((x) => move(prism(4, 0.035, 0.05, "paddy", 0.025), x, -0.004, z)))],
  "ground/gravel-jp": () => plain("concrete", ...pebbles([[-0.3, 0.2], [0.1, 0.35], [0.3, -0.1], [-0.12, -0.3], [0, 0.05], [-0.4, -0.1]], ["white", "stone-light"])),
  "ground/lane-jp": () => plain("steel-dark", ...pebbles([[0.22, 0.18], [-0.3, -0.12]], ["steel"]).map((p) => scale(p, 1, 0.4, 1))),
  // Boards the length of the room.
  "ground/wood-floor": () => [slab("sal"), ...ROWS.map((x) => through(block(0.24, 0.02, 1, "wood-floor", x, -0.012, 0, 0)))],
};

/** A Japanese cedar: a tall straight trunk and a dense dark cone. */
export const cedar = (): Part[] => [prism(6, 0.06, 0.5, "bark"), move(lathe([[0.16, 0], [0.33, 0.1], [0.3, 0.4], [0.2, 0.85], [0.09, 1.2], [0, 1.35]], 9, "cedar"), 0, 0.28, 0), move(lathe([[0.1, 0], [0.18, 0.06], [0, 0.4]], 7, "pine"), 0.13, 0.5, 0.12)];

/** A clump of bamboo: green jointed canes, with leaves at their tops. */
export function bamboo(): Part[] {
  const canes = [[-0.25, 0.1, 1.3], [-0.08, -0.2, 1.5], [0.12, 0.14, 1.4], [0.27, -0.12, 1.2], [0.02, 0.3, 1.1], [-0.3, -0.28, 1.25]];
  return canes.flatMap(([x, z, h], i) => [move(prism(6, 0.028, h, "bamboo", 0.018), x, 0, z), ...[0.3, 0.6, 0.9].map((y) => move(prism(6, 0.033, 0.014, "bamboo-leaf"), x, y, z)), ...[0, 1, 2].map((k) => move(turnY(turnZ(box(0.3, 0.012, 0.07, "bamboo-leaf", 0.004), -0.35), i + k * 2.1), x + Math.sin(i + k * 2.1) * 0.06, h - 0.08 - k * 0.13, z + Math.cos(i + k * 2.1) * 0.06))]);
}

/** A persimmon tree: bare in winter, its last orange fruit still on it. */
export const persimmon = (): Part[] => [...bareTree(0.6, 0.06, "bark-grey", 0.38), ...[[0.12, 0.62, 0.34], [0.32, 0.78, 0.1], [0.2, 0.7, -0.24], [-0.18, 0.66, -0.3], [-0.34, 0.8, 0.02], [-0.2, 0.62, 0.26], [0, 0.86, 0.12]].map(([x, y, z]) => move(lathe([[0.025, 0], [0.048, 0.025], [0.04, 0.055], [0, 0.06]], 7, "persimmon"), x, y, z))];

/** A camellia: a rounded dark bush with red flowers. */
export const camellia = (): Part[] => [move(lathe([[0.26, 0], [0.38, 0.14], [0.38, 0.36], [0.22, 0.56], [0, 0.6]], 8, "camellia-leaf"), 0, 0.02, 0),
  ...[[0.2, 0.42, 0.28], [0.36, 0.28, 0.06], [-0.1, 0.34, 0.36], [-0.32, 0.38, 0.14], [0.05, 0.56, 0.12], [0.3, 0.2, 0.26]].flatMap(([x, y, z]) => [block(0.085, 0.05, 0.085, "camellia", x, y, z, 0.02), block(0.03, 0.03, 0.03, "flame", x * 1.04, y + 0.03, z * 1.04, 0.008)])];

// Dhamma Adicca.

/** The meditation hall: cream walls under a green metal roof. */
export const meditationHall = (): Building => walkIn({ wall: "wall-cream", band: "wood-slat", roof: "roof-green", frame: "navy", rise: 0.95 });

/** The dining hall: the old building, a dark green hipped roof on cream walls. */
export const diningHall = (): Building => walkIn({ wall: "wall-cream", band: "roof-green", roof: "roof-green", frame: "sal-light", rise: 0.75, hipped: true });

/** A guest house, 5 × 5 cells, walked into: cream walls and dark slats under blue-black tiles. */
export const guestHouse = (): Building => walkIn({ wall: "wall-cream", band: "wood-slat", roof: "navy", frame: "wood-slat", size: [2, 2], rise: 0.85, hipped: true });

/** One of a row of meditation cells in a long low cream building: a small room open at its front, with a cushion. */
export function cell(): Part[] {
  return [block(1, 0.05, 0.94, "concrete", 0, 0, 0, 0.01), block(1, 0.6, 0.1, "wall-cream", 0, 0.05, -0.42, 0.01), ...[-0.46, 0.46].map((x) => block(0.08, 0.6, 0.94, "wall-cream", x, 0.05, 0, 0.01)), hull([[-0.5, 0.65, 0.5], [0.5, 0.65, 0.5], [-0.5, 0.65, -0.5], [0.5, 0.65, -0.5], [-0.5, 0.86, -0.5], [0.5, 0.86, -0.5]], "mint"),
    block(0.5, 0.04, 0.5, "navy", 0, 0.05, -0.1, 0.012), move(lathe([[0.15, 0], [0.18, 0.04], [0.16, 0.09], [0, 0.1]], 10, "mid-blue"), 0, 0.09, -0.1)];
}

/** A fence of level brown slats, between the men's area and the women's. */
export const slatFence = (): Part[] => [...[-0.46, 0, 0.46].map((x) => block(0.06, 0.8, 0.06, "sal", x, 0, -0.03, 0.01)), ...[0.06, 0.19, 0.32, 0.45, 0.58, 0.71].map((y) => block(1, 0.09, 0.025, "wood-slat", 0, y, 0.01, 0.005))];

/** The round garden, 3 × 3 cells: a ring of clipped shrubs about a stone, on raked gravel. */
export const roundGarden = (): Part[] => [prism(16, 1.4, 0.05, "stone-light"), move(prism(16, 1.32, 0.03, "wall-cream"), 0, 0.04, 0), ...around(10, 1.08, (i) => lathe([[0.17, 0], [0.24, 0.08], [0.2, 0.24], [0, 0.32]], 8, i % 3 ? "camellia-leaf" : "hedge")).map((p) => move(p, 0, 0.05, 0)),
  move(lathe([[0.2, 0], [0.28, 0.12], [0.18, 0.4], [0, 0.5]], 6, "rock"), 0.1, 0.05, 0), move(lathe([[0.16, 0], [0.18, 0.06], [0, 0.2]], 6, "rock-dark"), -0.3, 0.05, 0.2)];

/** A dormitory, 3 × 1 cells: cream walls, a row of windows, a mint-green roof. */
export const dormitory = (): Part[] => [...building(2.8, 0.78, 0.6, 0, 0, "wall-cream", "mint", { band: "white", rise: 0.32 }), ...[-1.1, -0.55, 0.55, 1.1].flatMap((x) => window(x, 0.32, 0.4, 0.28, 0.2, "white")), block(0.28, 0.46, 0.04, "sal-light", 0, 0.1, 0.4, 0.01), block(0.5, 0.05, 0.2, "concrete", 0, 0, 0.47, 0.012)];

/** A servers' cottage, one cell: small and cream, with a green roof. */
export const cottage = (): Part[] => [...building(0.74, 0.66, 0.46, 0, -0.02, "wall-cream", "roof-green", { band: "white", rise: 0.28 }), block(0.18, 0.36, 0.04, "sal-light", -0.14, 0.1, 0.31, 0.008), ...window(0.17, 0.27, 0.31, 0.16, 0.15, "white")];

/** A shoe shelf, with shoes and slippers in it. */
export function getabako(): Part[] {
  const pair = (x: number, y: number, colour: Colour) => [-0.035, 0.035].map((dx) => block(0.05, 0.045, 0.15, colour, x + dx, y, 0.03, 0.015));
  return [block(0.84, 0.56, 0.02, "wood-floor", 0, 0, -0.13, 0.004), ...[-0.42, -0.14, 0.14, 0.42].map((x) => block(0.025, 0.56, 0.28, "wood-floor", x, 0, 0, 0.005)), ...[0.02, 0.2, 0.38, 0.55].map((y) => block(0.86, 0.02, 0.28, "wood-floor", 0, y, 0, 0.005)),
    ...pair(-0.28, 0.04, "tyre"), ...pair(0, 0.04, "leather"), ...pair(0.28, 0.22, "cloth-red"), ...pair(-0.28, 0.22, "white"), ...pair(0, 0.4, "cloth-sky"), ...pair(0.28, 0.4, "cloth-sky")];
}

// Mutsuzawa.

/** A farmhouse, 2 × 2 cells (half a cell towards +x and +z): a tiled hipped roof, sliding doors behind a veranda, persimmons drying under the eaves. */
export function house(): Part[] {
  const c = 0.5, front = 0.98;
  const strings = [-0.1, 0.15, 0.85, 1.1].flatMap((x) => [block(0.008, 0.3, 0.008, "straw", x, 0.38, front + 0.2, 0), ...[0.38, 0.47, 0.56].map((y) => block(0.055, 0.055, 0.055, "persimmon", x, y, front + 0.2, 0.018))]);
  return [...building(1.55, 1.2, 0.62, c, 0.38, "plaster", "kawara", { band: "sal", rise: 0.62, hipped: true }), move(hipRoof(1.0, 0.7, 0.36, "kawara"), c, 1.12, 0.38), block(1.0, 0.03, 0.05, "steel-dark", c, 1.44, 0.38, 0.01),
    ...[-0.02, 0.33, 0.67, 1.02].map((x) => block(0.32, 0.42, 0.03, "wall-cream", x, 0.16, front, 0.004)), ...[-0.18, 0.15, 0.5, 0.85, 1.18].map((x) => block(0.03, 0.46, 0.05, "sal", x, 0.14, front, 0.004)), block(1.4, 0.02, 0.045, "sal", c, 0.36, front, 0.002),
    block(1.6, 0.05, 0.28, "wood-floor", c, 0.12, front + 0.14, 0.008), ...[-0.24, 1.24].map((x) => block(0.05, 0.62, 0.05, "sal", x, 0, front + 0.26, 0.008)), ...strings];
}

/** A convenience store, 3 × 2 cells (half a cell towards +z): a flat roof, a lit glass front and one plain stripe. */
export function konbini(): Part[] {
  const oz = 0.45, front = oz + 0.76;
  const goods: Colour[] = ["flag-red", "flag-yellow", "flag-green", "white", "flag-blue", "persimmon", "pink"];
  return [block(2.8, 0.06, 1.7, "concrete", 0, 0, oz, 0.01), block(2.7, 0.85, 1.5, "white", 0, 0.06, oz, 0.02), block(2.8, 0.2, 1.6, "white", 0, 0.86, oz, 0.015), block(2.82, 0.08, 1.62, "shop-stripe", 0, 0.92, oz, 0.008),
    block(1.0, 0.56, 0.03, "window-warm", -0.72, 0.16, front, 0.006), block(0.8, 0.56, 0.03, "window-warm", 0.88, 0.16, front, 0.006), ...goods.map((g, i) => block(0.09, 0.1 + (i % 3) * 0.03, 0.03, g, -1.12 + i * 0.13, 0.18, front + 0.012, 0.008)), ...goods.slice(0, 5).map((g, i) => block(0.09, 0.09, 0.03, g, 0.6 + i * 0.14, 0.42, front + 0.012, 0.008)),
    ...[0.03, 0.31].map((x) => block(0.26, 0.62, 0.035, "glass", x, 0.08, front, 0.006)), block(0.014, 0.62, 0.045, "steel", 0.17, 0.08, front, 0)];
}

/** A drinks machine, lit, with its rows of cans and bottles. */
export const vendingMachine = (): Part[] => [block(0.56, 0.95, 0.4, "deep-blue", 0, 0, 0, 0.02), block(0.48, 0.46, 0.02, "white", 0, 0.42, 0.2, 0.006), ...[0.46, 0.61, 0.76].flatMap((y, r) => [-0.17, -0.085, 0, 0.085, 0.17].map((x, i) => move(prism(8, 0.027, 0.09, (["flag-red", "flag-green", "flag-yellow", "cream", "mid-blue"] as Colour[])[(i + r) % 5]), x, y, 0.215))), block(0.36, 0.1, 0.02, "timber", 0, 0.12, 0.2, 0.01), block(0.07, 0.07, 0.02, "steel", 0.17, 0.3, 0.2, 0.004)];

/** A small stone Jizō by the lane, in a red bib and cap, with a cup before him. */
export const jizo = (): Part[] => [block(0.42, 0.14, 0.38, "stone", 0, 0, 0, 0.03), move(lathe([[0.12, 0], [0.15, 0.05], [0.13, 0.22], [0.08, 0.32], [0, 0.33]], 10, "stone-light"), 0, 0.14, 0), move(lathe([[0.05, 0], [0.095, 0.05], [0.095, 0.12], [0.05, 0.18], [0, 0.19]], 10, "stone-light"), 0, 0.44, 0),
  hull([[-0.09, 0.44, 0.06], [0.09, 0.44, 0.06], [-0.11, 0.3, 0.13], [0.11, 0.3, 0.13], [0, 0.25, 0.15], [-0.09, 0.44, 0.09], [0.09, 0.44, 0.09], [0, 0.26, 0.17]], "bib-red"), move(dome(0.105, 0.09, "bib-red", 10, 3), 0, 0.555, 0), ...[-0.035, 0.035].map((x) => block(0.03, 0.007, 0.01, "stone", x, 0.54, 0.092, 0)), move(prism(8, 0.03, 0.05, "white", 0.035), 0.12, 0.14, 0.14)];

/** A shrine gate, vermilion, walked through. */
export const torii = (): Part[] => [...[-0.38, 0.38].flatMap((x) => [move(prism(8, 0.05, 1.12, "vermilion", 0.045), x, 0, 0), move(prism(8, 0.07, 0.08, "timber"), x, 0, 0)]), block(0.92, 0.07, 0.07, "vermilion", 0, 0.88, 0, 0.01), block(0.07, 0.16, 0.05, "vermilion", 0, 0.94, 0, 0.006),
  hull([[-0.6, 1.16, -0.06], [0.6, 1.16, -0.06], [-0.6, 1.16, 0.06], [0.6, 1.16, 0.06], [-0.35, 1.1, -0.06], [0.35, 1.1, -0.06], [-0.35, 1.1, 0.06], [0.35, 1.1, 0.06], [-0.62, 1.24, 0], [0.62, 1.24, 0]], "vermilion"), block(1.28, 0.04, 0.15, "timber", 0, 1.23, 0, 0.01)];

/** Stone steps up into the cedars. */
export const stoneSteps = (): Part[] => [0, 1, 2, 3].map((i) => block(0.9, 0.09 * (i + 1), 0.25, i % 2 ? "stone" : "stone-light", 0, 0, 0.375 - i * 0.25, 0.015));

/** A kei truck: white and tiny, its flat bed behind a snub cab. */
export const keiTruck = (): Part[] => [...[[-0.18, 0.26], [0.18, 0.26], [-0.18, -0.26], [0.18, -0.26]].map(([x, z]) => move(wheel(0.09, 0.06, "tyre", 10), x, 0, z)), block(0.4, 0.08, 0.84, "white", 0, 0.1, 0, 0.02), block(0.4, 0.32, 0.3, "white", 0, 0.16, 0.26, 0.04), block(0.35, 0.14, 0.31, "glass", 0, 0.31, 0.262, 0.02),
  ...[-0.19, 0.19].map((x) => block(0.02, 0.1, 0.5, "white", x, 0.18, -0.16, 0.004)), block(0.4, 0.1, 0.02, "white", 0, 0.18, -0.41, 0.004), ...[-0.13, 0.13].map((x) => block(0.06, 0.04, 0.015, "cream", x, 0.18, 0.415, 0.006)), ...[-0.08, 0.06].map((x, i) => block(0.12, 0.1, 0.16, i ? "persimmon" : "leaf-light", x, 0.18, -0.2, 0.02))];

/** A bus stop: a round sign on a pole with its timetable, and a bench. */
export const busStop = (): Part[] => [block(0.04, 1.0, 0.04, "steel", -0.3, 0, 0, 0.006), move(turnX(prism(8, 0.1, 0.05, "concrete"), 0), -0.3, 0, 0), move(turnX(prism(14, 0.14, 0.02, "white"), Math.PI / 2), -0.3, 1.0, 0.02), block(0.26, 0.05, 0.025, "persimmon", -0.3, 0.98, 0.035, 0.004), block(0.18, 0.26, 0.02, "white", -0.3, 0.55, 0.03, 0.004),
  block(0.5, 0.035, 0.18, "wood-slat", 0.16, 0.22, 0, 0.008), block(0.5, 0.16, 0.025, "wood-slat", 0.16, 0.32, -0.09, 0.006), ...[-0.02, 0.34].flatMap((x) => [block(0.03, 0.48, 0.03, "steel-dark", x, 0, -0.08, 0.004), block(0.03, 0.22, 0.03, "steel-dark", x, 0, 0.07, 0.004)])];

// Things carried.

/** The centre's indoor slippers. */
export const slippers = (): Part[] => [-0.075, 0.075].flatMap((x) => [block(0.11, 0.025, 0.29, "cloth-sky", x, 0, 0, 0.01), move(gable(0.12, 0.14, 0.06, "navy"), x, 0.025, 0.07), block(0.115, 0.035, 0.14, "navy", x, 0.015, 0.07, 0.012)]);

/** Two rice balls, with their strips of nori. */
export const onigiri = (): Part[] => [-0.13, 0.13].flatMap((x, i) => {
  const face = (z: number, s: number) => [[-0.12 * s, 0.02, z], [0.12 * s, 0.02, z], [-0.1 * s, 0, z], [0.1 * s, 0, z], [-0.03 * s, 0.2 * s, z], [0.03 * s, 0.2 * s, z]] as [number, number, number][];
  return [move(turnY(hull([...face(-0.05, 1), ...face(0.05, 1)], "rice-white"), i * 0.3 - 0.15), x, 0, i * 0.06), move(turnY(block(0.08, 0.1, 0.108, "nori", 0, 0, 0, 0.006), i * 0.3 - 0.15), x, 0, i * 0.06)];
});
