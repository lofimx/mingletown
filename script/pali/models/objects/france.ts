// Dhamma Mahi and Champignelles in early winter (pure): frosty grass, bare
// oaks, white render under terracotta tiles, a larch hall under rust-red
// metal, ochre pavilions, and a Burgundy village of pale stone. No shop or
// house is a real one, and no sign carries a name. Doors towards +z.
import { around, beam, block, hipRoof, hull, lathe, move, prism, scale, standing, turnX, turnY, wheel, type Building, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { plain, slab } from "./ground.ts";
import { boarding, building, walkIn, window } from "./buildings.ts";
import { bareTree, key, spire } from "./quebec.ts";

const blade = (x: number, z: number, colour: Colour): Part => move(turnY(prism(3, 0.03, 0.06, colour, 0), x * 7), x, -0.005, z);

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/frost-grass": () => plain("frost", blade(-0.25, 0.2, "frost-white"), blade(0.28, -0.3, "frost-white"), blade(0.1, 0.32, "grass-dark"), blade(-0.3, -0.25, "frost-white")),
  "ground/lane": () => plain("asphalt", block(0.04, 0.008, 0.05, "rock-dark", 0.2, -0.002, 0.25, 0.003), block(0.05, 0.008, 0.04, "rock-dark", -0.3, -0.002, -0.2, 0.003)),
  // Cream floor tiles, in the hall.
  "ground/tiles": () => [slab("concrete"), ...[-0.25, 0.25].flatMap((x) => [-0.25, 0.25].map((z) => block(0.48, 0.02, 0.48, "tile-cream", x, -0.012, z, 0.006)))],
};

/** An oak in winter: broad, gnarled and bare. */
export const oak = (): Part[] => [...bareTree(0.62, 0.11, "oak-bark", 0.46, "straw-dark"), ...around(5, 0.09, () => block(0.07, 0.06, 0.12, "oak-bark", 0, 0, 0, 0.02))];

/** A clipped hawthorn hedge, frosted along its top. */
export const hedge = (): Part[] => [block(1, 0.42, 0.36, "hedge", 0, 0, 0, 0.05), block(0.9, 0.03, 0.26, "frost-white", 0, 0.41, 0, 0.012), ...[-0.3, 0.05, 0.36].map((x) => block(0.025, 0.025, 0.015, "cloth-red", x, 0.26, 0.18, 0.005))];

// Dhamma Mahi.

/** The main building, an old holiday camp, 5 × 2 cells (half a cell towards +z): a two-storey pavilion under a hipped terracotta roof between two low wings. */
export function mainBuilding(): Part[] {
  const oz = 0.5;
  const wing = (x: number) => [...building(1.3, 1.5, 0.7, x, oz, "render", "tile-red", { band: "white", rise: 0.4, hipped: true }), ...window(x - 0.3, 0.36, oz + 0.76, 0.2, 0.28, "sal-light"), ...window(x + 0.3, 0.36, oz + 0.76, 0.2, 0.28, "sal-light")];
  const front = oz + 0.86;
  return [...wing(-1.65), ...wing(1.65), ...building(2, 1.7, 1.3, 0, oz, "render", "tile-red", { band: "white", rise: 0.6, hipped: true }),
    ...[-0.65, 0.65].flatMap((x) => [...window(x, 0.34, front, 0.22, 0.34, "sal-light"), ...window(x, 0.96, front, 0.22, 0.26, "sal-light")]), ...window(0, 0.96, front, 0.3, 0.26, "sal-light"),
    block(0.5, 0.62, 0.05, "sal", 0, 0.1, front, 0.01), block(0.4, 0.5, 0.055, "window-warm", 0, 0.14, front + 0.003, 0.01), block(0.9, 0.07, 0.3, "concrete", 0, 0, front + 0.14, 0.015)];
}

function farm(wall: Colour, roof: Colour): Part[] {
  const oz = 0.5, front = oz + 0.71;
  return [...building(2.5, 1.4, 1.1, 0, oz, wall, roof, { band: wall, rise: 0.6, hipped: true }), ...[-0.85, -0.2].flatMap((x) => window(x, 0.82, front, 0.2, 0.26, "sal-light")), ...window(-0.85, 0.34, front, 0.2, 0.28, "sal-light"), ...window(0.7, 0.82, front, 0.2, 0.26, "sal-light"),
    block(0.28, 0.52, 0.05, "sal", -0.25, 0.1, front, 0.01), block(0.74, 0.6, 0.05, "sal-light", 0.7, 0.1, front, 0.01), block(0.015, 0.58, 0.055, "sal", 0.7, 0.11, front + 0.003, 0), block(0.2, 0.55, 0.2, "brick", 0.75, 1.35, oz - 0.2, 0.01)];
}

/** The managers' farmhouse, 3 × 2 cells: white render, terracotta tiles, wooden garage doors. */
export const farmhouse = (): Part[] => farm("render", "tile-red");

/** A village farmhouse, the same shape in Burgundy stone under brown tiles. */
export const farmhouseStone = (): Part[] => farm("stone-burgundy", "tile-brown");

/** The barn, 5 × 5 cells, walked into: stone and timber. The office is inside. */
export const barn = (): Building => walkIn({ wall: "stone-burgundy", band: "sal", roof: "tile-brown", frame: "sal", size: [2, 2], rise: 1.2 });

/** A pavilion of rooms, 3 × 1 cells: ochre render, a row of wooden doors and windows, a grey metal roof. */
export const pavilion = (): Part[] => [...building(2.8, 0.76, 0.62, 0, 0, "ochre-render", "steel-dark", { band: "sal-light", rise: 0.3, hipped: true }),
  ...[-0.93, 0, 0.93].flatMap((x) => [block(0.2, 0.46, 0.04, "sal-light", x - 0.17, 0.1, 0.39, 0.01), ...window(x + 0.17, 0.32, 0.39, 0.2, 0.22, "sal-light")]), block(2.8, 0.05, 0.2, "concrete", 0, 0, 0.48, 0.012)];

/** The meditation hall: upright larch boards under a low rust-red metal roof, white doors. */
export function meditationHall(): Building {
  const hall = walkIn({ wall: "larch", band: "sal-light", roof: "rust-metal", frame: "white", rise: 0.7, boards: "sal-light" });
  return { ...hall, body: [...hall.body, ...[-1, 1].map((s) => move(turnY(block(0.3, 0.56, 0.03, "white", s * 0.15, 0, 0, 0.008), s * -1.3), s * 0.32, 0.1, 2.1))] }; // the doors, standing open
}

/** One of a row of meditation cells in a long white block: a small room open at its front, a navy cushion inside. */
export function cell(): Part[] {
  return [block(1, 0.05, 0.94, "concrete", 0, 0, 0, 0.01), block(1, 0.66, 0.1, "white", 0, 0.05, -0.42, 0.01), ...[-0.46, 0.46].map((x) => block(0.08, 0.66, 0.94, "white", x, 0.05, 0, 0.01)), block(1, 0.05, 0.98, "steel-dark", 0, 0.71, -0.02, 0.01),
    block(0.5, 0.04, 0.5, "navy", 0, 0.05, -0.1, 0.012), move(lathe([[0.15, 0], [0.18, 0.04], [0.16, 0.09], [0, 0.1]], 10, "navy"), 0, 0.09, -0.1)];
}

/** The dining room, a wing of the main building: white render, terracotta tiles. */
export const diningHall = (): Building => walkIn({ wall: "render", band: "white", roof: "tile-red", frame: "sal-light", rise: 0.7, hipped: true });

/** A dining table with a blue cloth, plates and white plastic chairs. */
export function cafeTable(): Part[] {
  const chair = (x: number, z: number) => [block(0.2, 0.025, 0.2, "white", x, 0.2, z, 0.008), block(0.2, 0.22, 0.02, "white", x, 0.22, z + Math.sign(z) * 0.1, 0.008), ...[-0.08, 0.08].flatMap((dx) => [-0.08, 0.08].map((dz) => block(0.02, 0.2, 0.02, "white", x + dx, 0, z + dz, 0)))];
  return [block(0.8, 0.04, 0.42, "sal-light", 0, 0.33, 0, 0.01), block(0.74, 0.045, 0.44, "cloth-sky", 0, 0.33, 0, 0.008), ...[-0.34, 0.34].flatMap((x) => [-0.16, 0.16].map((z) => block(0.04, 0.33, 0.04, "sal-light", x, 0, z, 0.006))),
    ...[-0.2, 0.2].flatMap((x) => [...chair(x, -0.34), ...chair(x, 0.34), move(lathe([[0.06, 0], [0.09, 0.012], [0.09, 0.018]], 10, "white"), x, 0.375, x * 0.4)]), move(prism(8, 0.03, 0.13, "glass", 0.02), 0, 0.375, 0.08)];
}

// Champignelles.

/** The village church, 3 × 3 cells: pale Burgundy stone and a slate spire. */
export function church(): Part[] {
  return [...building(2.2, 1.7, 0.95, 0.2, -0.2, "stone-burgundy", "tile-brown", { band: "stone-burgundy", rise: 0.9 }), block(0.8, 1.6, 0.8, "stone-burgundy", -0.75, 0, 0.7, 0.03), block(0.88, 0.06, 0.88, "stone", -0.75, 1.55, 0.7, 0.012), spire(0.72, 1.7, 1.61, 0.7, "slate"),
    ...window(-0.75, 1.1, 1.11, 0.14, 0.3, "stone"), block(0.36, 0.62, 0.04, "sal", -0.75, 0.02, 1.11, 0.01), ...[0.1, 0.65, 1.1].flatMap((x) => window(x, 0.36, 0.66, 0.13, 0.42, "stone")), ...[-0.42, 0.42].map((dx) => block(0.1, 1.0, 0.12, "stone", -0.75 + dx, 0, 1.1, 0.01))]
    .map((p) => (p.colour === "slate" ? move(p, -0.75, 0, 0) : p));
}

/** The boulangerie, 2 × 2 cells (half a cell towards +x and +z): a shopfront with loaves in its window under a striped awning. */
export function boulangerie(): Part[] {
  const c = 0.5, front = 1.17;
  const stripes = Array.from({ length: 7 }, (_, i) => {
    const x = c - 0.75 + i * 0.25, w = 0.125;
    return hull([[x - w, 0.94, front], [x + w, 0.94, front], [x - w, 0.74, front + 0.3], [x + w, 0.74, front + 0.3], [x - w, 0.97, front], [x + w, 0.97, front], [x - w, 0.69, front + 0.3], [x + w, 0.69, front + 0.3]], i % 2 ? "cream" : "awning");
  });
  const loaves = Array.from({ length: 5 }, (_, i) => move(turnX(block(0.05, 0.3, 0.045, "crust", 0, 0, 0, 0.015), -0.12), 0.0 + i * 0.075, 0.34, front + 0.03));
  return [...building(1.7, 1.5, 1.35, c, 0.4, "stone-burgundy", "tile-brown", { band: "stone", rise: 0.5 }), ...stripes, block(0.84, 0.44, 0.03, "sal", 0.22, 0.26, front, 0.008), block(0.76, 0.36, 0.035, "window-warm", 0.22, 0.3, front, 0.008), ...loaves, ...[0.42, 0.52].map((x) => move(lathe([[0.05, 0], [0.06, 0.03], [0.04, 0.06], [0, 0.065]], 8, "crust"), x, 0.32, front + 0.03)),
    block(0.3, 0.6, 0.04, "awning", 0.98, 0.1, front, 0.01), block(0.2, 0.36, 0.045, "glass", 0.98, 0.28, front, 0.008), ...[0.15, 0.85].flatMap((x) => window(x, 1.1, front, 0.2, 0.26, "cloth-sky"))];
}

/** Two little café tables, their chairs folded against them for the winter. */
export function cafeTerrace(): Part[] {
  const table = (x: number, z: number) => [move(prism(12, 0.17, 0.02, "steel"), x, 0.38, z), move(prism(6, 0.02, 0.38, "timber"), x, 0, z), move(prism(8, 0.1, 0.02, "timber"), x, 0, z), ...[-0.05, 0.03].map((dx) => move(turnX(block(0.22, 0.5, 0.02, "shop-green", 0, 0, 0, 0.006), -0.3), x + dx, 0, z + 0.32))];
  return standing([...table(-0.22, -0.18), ...table(0.24, 0.06)]);
}

/** The mairie, 3 × 2 cells (half a cell towards +z): stone, steps, tall windows and the tricolour over its door. */
export function mairie(): Part[] {
  const oz = 0.45, front = oz + 0.76;
  return [...building(2.5, 1.5, 1.3, 0, oz, "render", "slate", { band: "stone-burgundy", rise: 0.6, hipped: true }), ...[-0.85, -0.45, 0.45, 0.85].flatMap((x) => [...window(x, 0.36, front, 0.17, 0.4, "stone-burgundy"), ...window(x, 0.98, front, 0.17, 0.28, "stone-burgundy")]),
    block(0.36, 0.64, 0.05, "sal", 0, 0.14, front, 0.01), block(0.7, 0.07, 0.34, "stone-burgundy", 0, 0, front + 0.16, 0.012), block(0.54, 0.07, 0.2, "stone-burgundy", 0, 0.07, front + 0.09, 0.012),
    beam([0, 0.9, front], [0, 1.22, front + 0.34], 0.02, "timber"), ...(["mid-blue", "white", "flag-red"] as Colour[]).map((c, i) => block(0.012, 0.2, 0.09, c, 0, 0.93 + i * 0.075, front + 0.12 + i * 0.085, 0.002)), block(0.44, 0.24, 0.3, "render", 0, 1.86, oz, 0.01), move(hipRoof(0.54, 0.4, 0.2, "slate"), 0, 2.1, oz)];
}

/** The inn, 5 × 5 cells, walked into: stone under brown tiles, with a bed upstairs in name only. */
export const inn = (): Building => walkIn({ wall: "stone-burgundy", band: "awning", roof: "tile-brown", frame: "awning", size: [2, 2], rise: 1.1, hipped: true });

/** An old washhouse, 3 × 2 cells (half a cell towards +z): a tiled roof on posts over a stone basin of water. */
export function lavoir(): Part[] {
  const oz = 0.5;
  return [block(2.7, 0.06, 1.7, "stone", 0, 0, oz, 0.012), ...[[0, -0.55, 2.0, 0.16], [0, 0.55, 2.0, 0.16], [-0.98, 0, 0.16, 1.1], [0.98, 0, 0.16, 1.1]].map(([x, z, w, d]) => block(w, 0.26, d, "stone-burgundy", x, 0.06, oz + z, 0.02)), block(1.86, 0.02, 1.0, "water", 0, 0.2, oz, 0.004),
    ...[-1.25, 0, 1.25].flatMap((x) => [-0.76, 0.76].map((z) => block(0.09, 0.85, 0.09, "sal", x, 0.06, oz + z, 0.012))), block(2.7, 0.9, 0.08, "stone-burgundy", 0, 0.06, oz - 0.8, 0.02), move(hipRoof(3.0, 1.95, 0.6, "tile-brown"), 0, 0.92, oz)];
}

/** A bicycle leaning on its stand, a basket on the front. */
export function bicycle(): Part[] {
  const rim = (z: number) => [...around(12, 0.17, () => block(0.095, 0.022, 0.022, "tyre", 0, 0, 0, 0)), move(prism(6, 0.02, 0.03, "steel"), 0, 0, 0)].map((p) => move(turnY(turnX(p, Math.PI / 2), Math.PI / 2), 0, 0.185, z));
  const c: Colour = "cloth-teal";
  return standing([...rim(-0.27), ...rim(0.27), beam([0, 0.19, -0.27], [0, 0.42, -0.12], 0.02, c), beam([0, 0.42, -0.12], [0, 0.42, 0.18], 0.022, c), beam([0, 0.19, -0.04], [0, 0.42, 0.18], 0.022, c), beam([0, 0.19, -0.04], [0, 0.48, -0.14], 0.022, c), beam([0, 0.19, -0.27], [0, 0.19, -0.04], 0.018, c), beam([0, 0.19, 0.27], [0, 0.52, 0.16], 0.02, c),
    block(0.07, 0.03, 0.15, "leather", 0, 0.48, -0.15, 0.01), block(0.34, 0.02, 0.02, "steel", 0, 0.52, 0.15, 0.004), block(0.2, 0.12, 0.14, "straw", 0, 0.42, 0.27, 0.015), beam([0, 0.19, -0.04], [0.12, 0, -0.06], 0.015, "steel")]);
}

/** A small car (no make or badge). */
export function car(): Part[] {
  const w = 0.44;
  return [...[[-0.2, 0.27], [0.2, 0.27], [-0.2, -0.27], [0.2, -0.27]].map(([x, z]) => move(wheel(0.1, 0.07, "tyre", 10), x, 0, z)), block(w, 0.18, 0.88, "cloth-sky", 0, 0.09, 0, 0.05),
    hull([[-0.2, 0.26, -0.38], [0.2, 0.26, -0.38], [-0.2, 0.26, 0.2], [0.2, 0.26, 0.2], [-0.17, 0.44, -0.32], [0.17, 0.44, -0.32], [-0.17, 0.44, 0.04], [0.17, 0.44, 0.04]], "glass"), block(0.36, 0.03, 0.4, "cloth-sky", 0, 0.435, -0.14, 0.012),
    ...[-0.15, 0.15].flatMap((x) => [block(0.08, 0.05, 0.02, "cream", x, 0.19, 0.435, 0.008), block(0.07, 0.05, 0.02, "flag-red", x, 0.19, -0.435, 0.008)]), block(0.4, 0.05, 0.04, "steel-dark", 0, 0.1, 0.44, 0.01)];
}

// Things carried.

/** Two baguettes in a sheet of paper. */
export const baguettes = (): Part[] => [...[-0.05, 0.05].flatMap((x, i) => [move(turnY(scale(move(turnX(move(prism(8, 0.045, 0.62, "crust", 0.035), 0, -0.31, 0), Math.PI / 2), 0, 0, 0), 1, 0.8, 1), i * 0.1), x, 0.045, 0), ...[-0.18, -0.06, 0.06, 0.18].map((z) => move(turnY(block(0.055, 0.012, 0.015, "cream", 0, 0, 0, 0.003), 0.6), x + z * i * 0.1, 0.075, z))]), block(0.24, 0.085, 0.2, "clapboard", 0, 0, 0.04, 0.02)];

const BENCH_SEAT = 0.24;

/** The hall's key, big, old and iron, left on a bench. */
export const hallKey = (): Part[] => key("steel-dark", 1.25).map((p) => move(turnY(p, Math.PI / 2), -0.1, BENCH_SEAT, 0));
