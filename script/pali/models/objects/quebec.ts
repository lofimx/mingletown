// Dhamma Suttama and Montebello in early winter (pure): snow, white pines,
// sage-green boards under pale metal roofs, and the village on the river
// with its silver steeple. No shop, church or person is a real one, and no
// sign carries a brand. Doors towards +z.
import { around, beam, block, dome, gable, hull, lathe, move, prism, standing, turnX, turnY, turnZ, wheel, type Building, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { pebbles, plain } from "./ground.ts";
import { boarding, building, walkIn, window } from "./buildings.ts";

/** A low mound of snow at (x, z), r across. */
const drift = (x: number, z: number, r: number, h = 0.03, y = 0): Part => move(dome(r, h, "snow", 7, 2), x, y, z);

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/snow": () => plain("snow", drift(-0.22, 0.18, 0.2, 0.025, -0.005), drift(0.27, -0.24, 0.13, 0.02, -0.005)),
  "ground/snow-path": () => plain("snow-path", drift(0.15, 0.2, 0.1, 0.012, -0.004), ...pebbles([[-0.3, -0.1], [0.1, -0.35]], ["gravel"])),
  "ground/gravel": () => plain("gravel", ...pebbles([[-0.3, 0.2], [0.1, 0.35], [0.3, -0.1], [-0.12, -0.3], [0, 0.05]], ["stone-light", "rock"])),
};

// Trees.

/** A tier of snowy needles: a dark cone with snow along its top. */
const tier = (r: number, h: number, y: number, needles: Colour): Part[] => [move(prism(8, r, h, needles, r * 0.3), 0, y, 0), move(prism(8, r * 0.72, h * 0.55, "snow", r * 0.24), 0, y + h * 0.5, 0)];

/** An eastern white pine: tall, its flat feathery layers apart, with snow on each. */
export function whitePine(): Part[] {
  return [prism(6, 0.06, 1.35, "bark-grey", 0.03), ...tier(0.44, 0.16, 0.42, "pine-dark"), ...tier(0.38, 0.15, 0.68, "pine-dark"), ...tier(0.28, 0.14, 0.93, "pine-dark"), ...tier(0.17, 0.18, 1.16, "pine-dark")];
}

/** A spruce: narrow and dark, its layers close. */
export function spruce(): Part[] {
  return [prism(6, 0.05, 0.3, "bark", 0.05), ...tier(0.34, 0.28, 0.16, "spruce"), ...tier(0.28, 0.27, 0.38, "spruce"), ...tier(0.21, 0.26, 0.6, "spruce"), move(prism(8, 0.13, 0.34, "spruce", 0), 0, 0.82, 0)];
}

/** Bare branches: a trunk h tall forking into thin boughs. */
export function bareTree(h: number, girth: number, bark: Colour, spread: number, leaves: Colour | null = null): Part[] {
  const boughs = [0.3, 1.5, 2.6, 3.8, 5.1].map((a, i): Part[] => {
    const y = h * (0.62 + (i % 3) * 0.13);
    const tip = [Math.sin(a) * spread, y + h * 0.42, Math.cos(a) * spread] as const;
    const mid = [Math.sin(a) * spread * 0.5, y + h * 0.18, Math.cos(a) * spread * 0.5] as const;
    const twig = [Math.sin(a + 0.7) * spread * 0.95, y + h * 0.3, Math.cos(a + 0.7) * spread * 0.95] as const;
    return [beam([0, y, 0], mid, girth * 0.55, bark), beam(mid, tip, girth * 0.36, bark), beam(mid, twig, girth * 0.3, bark), ...(leaves && i % 2 === 0 ? [block(0.05, 0.03, 0.05, leaves, tip[0], tip[1] - 0.02, tip[2], 0.01)] : [])];
  });
  return [prism(6, girth, h, bark, girth * 0.55), ...boughs.flat()];
}

/** A maple in winter: grey, with a few red leaves left. */
export const maple = (): Part[] => [...bareTree(0.75, 0.07, "bark-grey", 0.4, "leaf-red"), drift(0, 0, 0.2, 0.04)];

/** A white birch: two white stems with dark marks. */
export function birch(): Part[] {
  const marks = [0.2, 0.38, 0.55, 0.7].map((y, i) => block(0.07, 0.018, 0.075, "timber", -0.02, y, i % 2 ? 0.01 : -0.01, 0.003));
  return standing([...bareTree(0.85, 0.045, "birch-bark", 0.32), ...marks.map((m) => move(m, 0.02, 0, 0)), move(turnZ(prism(6, 0.035, 0.8, "birch-bark", 0.015), -0.18), 0.1, 0, 0.06)]);
}

/** The plough's ridge of snow along a road. */
export function snowbank(): Part[] {
  return [hull([[-0.5, 0, -0.32], [0.5, 0, -0.32], [0.5, 0, 0.34], [-0.5, 0, 0.34], [-0.5, 0.26, -0.08], [-0.1, 0.32, 0.05], [0.5, 0.24, 0]], "snow"), drift(0.2, 0.2, 0.18, 0.12), block(0.1, 0.06, 0.08, "snow-shade", -0.25, 0, 0.36, 0.02)];
}

// Dhamma Suttama.

const SNOWY = (w: number, d: number, y: number): Part => move(gable(w * 0.94, d * 0.5, 0.2, "snow"), 0, y, 0);

/** The main building, 5 × 2 cells (its middle half a cell towards +z): two storeys of sage-green boards under a pale metal roof. */
export function mainBuilding(): Part[] {
  const oz = 0.5, front = oz + 0.86;
  return [
    ...building(4.7, 1.7, 1.2, 0, oz, "sage", "roof-pale", { band: "white", rise: 0.5 }),
    ...boarding(-2.3, 2.3, front, 0.1, 1.2, "sage-dark", 0.19),
    ...[-1.9, -1.2, 1.2, 1.9].flatMap((x) => [...window(x, 0.3, front, 0.24, 0.3, "white"), ...window(x, 0.86, front, 0.24, 0.24, "white")]),
    ...window(0, 0.86, front, 0.5, 0.24, "white"),
    block(0.52, 0.56, 0.05, "white", 0, 0.1, front, 0.01), block(0.4, 0.5, 0.06, "window-warm", 0, 0.12, front + 0.004, 0.01), // the doors
    move(gable(1.1, 0.5, 0.2, "roof-pale"), 0, 0.72, front + 0.12), ...[-0.48, 0.48].map((x) => block(0.05, 0.64, 0.05, "white", x, 0.08, front + 0.28, 0.01)), // the porch
    block(1.1, 0.06, 0.4, "concrete", 0, 0, front + 0.14, 0.015),
    move(SNOWY(4.9, 1.7, 1.62), 0, 0, oz),
  ];
}

/** The old building of the 1970s, 3 × 2 cells: grey boards, two shed roofs leaning together, tall narrow windows. */
export function annex(): Part[] {
  const oz = 0.5;
  const shed = (x0: number, x1: number, low: number, high: number): Part[] => [
    hull([[x0, 0, -0.3], [x1, 0, -0.3], [x1, 0, 1.3], [x0, 0, 1.3], [x0, low, -0.3], [x0, low, 1.3], [x1, high, -0.3], [x1, high, 1.3]], "old-boards"),
    hull([[x0 - 0.08, low, -0.4], [x0 - 0.08, low, 1.4], [x1 + 0.08, high + 0.02, -0.4], [x1 + 0.08, high + 0.02, 1.4], [x0 - 0.08, low + 0.07, -0.4], [x0 - 0.08, low + 0.07, 1.4], [x1 + 0.08, high + 0.09, -0.4], [x1 + 0.08, high + 0.09, 1.4]], "snow"),
  ];
  return [...shed(-1.35, 0.1, 0.6, 1.25), ...shed(1.35, 0.1, 0.55, 0.95), ...boarding(-1.35, 1.35, oz + 0.8, 0, 0.6, "steel-dark", 0.2),
    ...[-0.95, -0.6, -0.25].flatMap((x) => window(x, 0.16, oz + 0.81, 0.1, 0.42, "timber")), block(0.24, 0.46, 0.04, "sal", 0.7, 0, oz + 0.81, 0.01)];
}

/** The meditation hall: a big cream block under a white metal roof. */
export const meditationHall = (): Building => walkIn({ wall: "wall-cream", band: "white", roof: "roof-silver", frame: "white", rise: 1.1, over: [SNOWY(6, 4, 1.5)] });

/** The dining hall: sage-green boards outside, the kitchen at its back. */
export const diningHall = (): Building => walkIn({ wall: "sage", band: "white", roof: "roof-pale", frame: "white", rise: 0.8, boards: "sage-dark", over: [SNOWY(6, 4, 1.28)] });

/** The office, 5 × 5 cells: a small sage-green wing of its own. */
export const office = (): Building => walkIn({ wall: "sage", band: "white", roof: "roof-pale", frame: "white", size: [2, 2], rise: 0.7, boards: "sage-dark", over: [SNOWY(4, 4, 1.2)] });

/** The village inn, 5 × 5 cells, walked into: cream boards and blue trim under a snowy roof. */
export const inn = (): Building => walkIn({ wall: "wall-cream", band: "deep-blue", roof: "roof-silver", frame: "deep-blue", size: [2, 2], rise: 0.9, boards: "white", over: [SNOWY(4, 4, 1.4)] });

/** A residence, 2 × 1 cells (half a cell towards +x): two storeys of sage-green boards. */
export function residence(): Part[] {
  const ox = 0.5;
  return [...building(1.8, 0.78, 0.95, ox, 0, "sage", "roof-pale", { band: "white", rise: 0.36 }), ...boarding(-0.38, 1.38, 0.4, 0.1, 0.95, "sage-dark"),
    ...[0.0, 1.0].flatMap((x) => [...window(x, 0.26, 0.4, 0.18, 0.22, "white"), ...window(x, 0.68, 0.4, 0.18, 0.18, "white")]), ...window(0.5, 0.68, 0.4, 0.18, 0.18, "white"),
    block(0.24, 0.46, 0.05, "white", 0.5, 0.1, 0.4, 0.01), block(0.18, 0.42, 0.055, "pine-wood", 0.5, 0.1, 0.403, 0.01), move(SNOWY(1.9, 0.8, 1.25), ox, 0, 0)];
}

/** A tall board fence, between the men's side and the women's. */
export function privacyFence(): Part[] {
  return [block(1, 0.05, 0.05, "sal", 0, 0.18, -0.03, 0.01), block(1, 0.05, 0.05, "sal", 0, 0.62, -0.03, 0.01),
    ...[-0.42, -0.25, -0.08, 0.09, 0.26, 0.43].map((x, i) => block(0.15, 0.82 + (i % 2) * 0.01, 0.03, "pine-wood", x, 0, 0, 0.008)), block(1, 0.035, 0.09, "snow", 0, 0.82, 0, 0.012)];
}

/** A low wall of big pale rocks along the lawn. */
export function stoneWall(): Part[] {
  return [...[[-0.34, 0.3], [0.02, 0.4], [0.37, 0.26]].map(([x, w], i) => block(w, 0.2 + i * 0.02, 0.32, i % 2 ? "stone-light" : "concrete", x, 0, 0, 0.05)),
    ...[[-0.18, 0.34], [0.22, 0.38]].map(([x, w]) => block(w, 0.13, 0.26, "stone-light", x, 0.2, 0, 0.04)), block(0.9, 0.04, 0.24, "snow", 0, 0.32, 0, 0.015)];
}

/** Cubbyholes of blue cushions by the hall's door. */
export function cubbyShelf(): Part[] {
  const holes = [0, 1].flatMap((row) => [-0.27, 0, 0.27].map((x, i) => block(0.18, 0.11, 0.2, i === 1 && row ? "white" : "royal-blue", x, 0.05 + row * 0.24, 0.04, 0.03)));
  return [block(0.86, 0.52, 0.03, "pine-wood", 0, 0, -0.12, 0.006), ...[-0.42, -0.14, 0.14, 0.42].map((x) => block(0.025, 0.52, 0.28, "pine-wood", x, 0, 0, 0.006)),
    ...[0.02, 0.26, 0.5].map((y) => block(0.86, 0.025, 0.28, "pine-wood", 0, y, 0, 0.006)), ...holes];
}

/** A trestle table with its two benches and steel bowls. */
export function trestleTable(): Part[] {
  return standing([block(0.86, 0.04, 0.34, "pine-wood", 0, 0.34, 0, 0.01), ...[-0.32, 0.32].flatMap((x) => [beam([x, 0, -0.14], [x, 0.34, 0.08], 0.035, "sal-light"), beam([x, 0, 0.14], [x, 0.34, -0.08], 0.035, "sal-light")]),
    ...[-0.34, 0.34].flatMap((z) => [block(0.84, 0.03, 0.13, "pine-wood", 0, 0.18, z, 0.008), ...[-0.34, 0.34].map((x) => block(0.04, 0.18, 0.1, "sal-light", x, 0, z, 0.006))]),
    ...[-0.24, 0.08, 0.3].map((x, i) => move(lathe([[0.04, 0], [0.07, 0.03], [0.07, 0.04]], 10, "steel"), x, 0.38, i % 2 ? -0.07 : 0.07))]);
}

/** An Adirondack chair with snow on its seat. */
export function adirondack(): Part[] {
  const slats = [-0.16, -0.08, 0, 0.08, 0.16].map((x, i) => move(turnX(block(0.07, 0.5 + 0.03 * (2 - Math.abs(i - 2)), 0.025, "pine-wood", 0, 0, 0, 0.006), -0.32), x, 0.14, -0.12));
  return [...slats, move(turnX(block(0.42, 0.03, 0.42, "pine-wood", 0, 0, 0, 0.008), 0.14), 0, 0.17, 0.08), move(turnX(block(0.36, 0.035, 0.3, "snow", 0, 0, 0, 0.012), 0.14), 0, 0.195, 0.1),
    ...[-0.25, 0.25].flatMap((x) => [block(0.1, 0.025, 0.5, "pine-wood", x, 0.32, 0.06, 0.006), block(0.04, 0.32, 0.05, "pine-wood", x, 0, 0.26, 0.006), block(0.04, 0.32, 0.05, "pine-wood", x, 0, -0.14, 0.006)])];
}

/** A Burmese kyizi: a flat triangular bronze gong, curved at its foot, hung by cords from a wooden frame, its mallet leaning by it. */
export function kyizi(): Part[] {
  const t = 0.02;
  const face = (z: number) => [[-0.25, 0.34, z], [0.25, 0.34, z], [0.17, 0.42, z], [0.05, 0.66, z], [-0.05, 0.66, z], [-0.17, 0.42, z]] as [number, number, number][];
  return standing([hull([...face(-t), ...face(t)], "bronze"), block(0.06, 0.95, 0.06, "sal", -0.36, 0, 0, 0.012), block(0.06, 0.95, 0.06, "sal", 0.36, 0, 0, 0.012), block(0.9, 0.06, 0.08, "sal", 0, 0.93, 0, 0.015),
    block(0.14, 0.04, 0.34, "sal", -0.36, 0, 0, 0.01), block(0.14, 0.04, 0.34, "sal", 0.36, 0, 0, 0.01), ...[-0.04, 0.04].map((x) => beam([x, 0.65, 0], [x * 2, 0.94, 0], 0.012, "straw")),
    beam([0.3, 0, 0.2], [0.34, 0.42, 0.06], 0.022, "sal-light"), move(prism(8, 0.045, 0.1, "sal"), 0.34, 0.4, 0.06)]);
}

/** Split logs stacked under a little roof. */
export function woodpile(): Part[] {
  const log = (x: number, y: number, i: number) => move(turnX(move(prism(6, 0.055, 0.42, i % 3 ? "bark" : "bark-grey"), 0, -0.21, 0), Math.PI / 2), x, y + 0.055, 0);
  const ends = (x: number, y: number) => block(0.06, 0.06, 0.015, "pine-wood", x, y + 0.025, 0.21, 0.01);
  const spots = [0, 1, 2, 3].flatMap((row) => Array.from({ length: 7 }, (_, i) => [-0.36 + i * 0.115 + (row % 2) * 0.03, row * 0.1] as const));
  return [...spots.map(([x, y], i) => log(x, y, i)), ...spots.map(([x, y]) => ends(x, y)), ...[-0.44, 0.44].map((x) => block(0.05, 0.6, 0.3, "sal", x, 0, 0, 0.01)), block(1, 0.04, 0.56, "sal-light", 0, 0.6, 0, 0.01), block(0.94, 0.06, 0.5, "snow", 0, 0.64, 0, 0.025)];
}

/** A pickup (no make or badge) with a plough blade on its front. */
export function pickup(): Part[] {
  return [
    ...[[-0.24, 0.24], [0.24, 0.24], [-0.24, -0.28], [0.24, -0.28]].map(([x, z]) => move(wheel(0.12, 0.08, "tyre", 10), x, 0, z)),
    block(0.46, 0.18, 0.9, "cloth-red", 0, 0.12, 0, 0.03), block(0.42, 0.2, 0.32, "cloth-red", 0, 0.3, 0.02, 0.04), block(0.38, 0.13, 0.33, "glass", 0, 0.34, 0.02, 0.02),
    ...[-0.21, 0.21].map((x) => block(0.04, 0.1, 0.42, "cloth-red", x, 0.3, -0.24, 0.01)), block(0.38, 0.06, 0.36, "snow", 0, 0.29, -0.25, 0.02), // snow in the bed
    ...[-0.15, 0.15].map((x) => block(0.07, 0.05, 0.02, "cream", x, 0.22, 0.45, 0.008)), move(turnX(block(0.6, 0.2, 0.03, "flag-yellow", 0, 0, 0, 0.01), 0.2), 0, 0.01, 0.48),
  ];
}

/** A rural mailbox on its post, flag up. */
export function mailbox(): Part[] {
  return [block(0.06, 0.55, 0.06, "sal", 0, 0, 0, 0.01), block(0.16, 0.12, 0.32, "steel", 0, 0.55, 0.03, 0.03), move(turnX(prism(8, 0.08, 0.32, "steel"), Math.PI / 2), 0, 0.67, -0.13), block(0.012, 0.12, 0.05, "flag-red", 0.09, 0.66, 0.08, 0.004), block(0.12, 0.03, 0.26, "snow", 0, 0.74, 0.03, 0.012)];
}

// Montebello.

/** A tapering spire on a w-wide tower. */
export const spire = (w: number, h: number, y: number, z: number, colour: Colour): Part => move(prism(8, w * 0.72, h, colour, 0), 0, y, z);

/** A village church, 3 × 3 cells: grey stone, a silver roof and a tall silver steeple over its door. */
export function church(): Part[] {
  return [
    ...building(1.7, 2.2, 0.95, 0, -0.3, "stone-light", "roof-silver", { band: "stone", rise: 0 }).slice(0, 3),
    move(turnY(gable(2.4, 2.0, 0.95, "roof-silver"), Math.PI / 2), 0, 1.05, -0.3),
    block(0.72, 1.75, 0.6, "stone-light", 0, 0, 1.0, 0.03), block(0.8, 0.07, 0.68, "stone", 0, 1.7, 1.0, 0.015), block(0.5, 0.36, 0.44, "roof-silver", 0, 1.77, 1.0, 0.02),
    ...window(0, 1.25, 1.31, 0.16, 0.28, "white"), spire(0.6, 1.3, 2.13, 1.0, "roof-silver"), block(0.025, 0.24, 0.025, "steel-dark", 0, 3.38, 1.0, 0.003), block(0.13, 0.025, 0.025, "steel-dark", 0, 3.52, 1.0, 0.003),
    block(0.34, 0.6, 0.04, "sal", 0, 0.05, 1.31, 0.01), block(0.6, 0.07, 0.24, "concrete", 0, 0, 1.38, 0.015),
    ...[-0.6, 0.6].flatMap((x) => window(x, 0.4, 0.82, 0.14, 0.36, "white")),
  ];
}

/** A village house, 2 × 2 cells (half a cell towards +x and +z): white clapboard, a steep silver roof, and a galerie with a rocking chair. */
export function house(): Part[] {
  const c = 0.5, front = 0.95;
  const boards = Array.from({ length: 6 }, (_, i) => block(1.52, 0.012, 0.012, "concrete", c, 0.22 + i * 0.11, front, 0));
  return [
    ...building(1.5, 1.2, 0.75, c, 0.34, "clapboard", "roof-silver", { band: "white", rise: 0.8 }), ...boards,
    ...window(0.05, 0.36, front, 0.22, 0.28, "cloth-red"), ...window(0.95, 0.36, front, 0.22, 0.28, "cloth-red"), block(0.24, 0.5, 0.05, "cloth-red", c, 0.12, front, 0.01),
    block(1.7, 0.12, 0.44, "sal-light", c, 0, 1.16, 0.015), ...[-0.28, 0.24, 0.76, 1.28].map((x) => block(0.045, 0.5, 0.045, "white", x, 0.12, 1.34, 0.008)), // the galerie
    hull([[-0.4, 0.62, 1.44], [1.4, 0.62, 1.44], [-0.4, 0.82, 0.9], [1.4, 0.82, 0.9], [-0.4, 0.58, 1.44], [1.4, 0.58, 1.44], [-0.4, 0.78, 0.9], [1.4, 0.78, 0.9]], "roof-silver"),
    block(0.18, 0.03, 0.16, "sal", 1.05, 0.24, 1.14, 0.005), block(0.18, 0.24, 0.025, "sal", 1.05, 0.26, 1.06, 0.005), ...[0.97, 1.13].map((x) => block(0.02, 0.03, 0.28, "sal", x, 0.12, 1.14, 0.005)),
    block(0.16, 0.5, 0.16, "brick", 1.0, 1.25, 0.2, 0.01),
  ];
}

/** The dépanneur, 3 × 2 cells (half a cell towards +z): a blank sign board, a window of goods, an ice chest. */
export function depanneur(): Part[] {
  const front = 1.22;
  const goods: Colour[] = ["flag-red", "flag-yellow", "white", "flag-green", "flower", "flag-blue"];
  return [
    ...building(2.7, 1.5, 0.8, 0, 0.45, "clapboard", "roof-pale", { band: "shop-green", rise: 0.3 }), block(2.1, 0.22, 0.08, "shop-green", 0, 0.78, front, 0.01),
    block(1.2, 0.4, 0.03, "white", -0.5, 0.24, front, 0.008), block(1.1, 0.34, 0.04, "window-warm", -0.5, 0.27, front, 0.008), ...goods.map((g, i) => block(0.1, 0.09 + (i % 3) * 0.03, 0.04, g, -0.92 + i * 0.17, 0.28, front + 0.012, 0.01)),
    block(0.34, 0.6, 0.04, "shop-green", 0.45, 0.1, front, 0.01), block(0.24, 0.34, 0.05, "glass", 0.45, 0.3, front, 0.01),
    block(0.42, 0.3, 0.22, "white", 1.02, 0, front + 0.14, 0.02), block(0.42, 0.04, 0.22, "mid-blue", 1.02, 0.3, front + 0.14, 0.01), move(SNOWY(2.8, 1.5, 1.0), 0, 0, 0.45),
  ];
}

/** The casse-croûte, 2 × 1 cells (half a cell towards +x): a roadside snack bar shut for the winter, a picnic table beside it. */
export function casseCroute(): Part[] {
  return standing([
    ...building(1.1, 0.7, 0.62, 0.1, -0.06, "clapboard", "roof-pale", { band: "cloth-red", rise: 0.18 }), block(0.7, 0.3, 0.04, "steel-dark", 0.02, 0.36, 0.3, 0.008), ...[0, 1, 2, 3].map((i) => block(0.68, 0.01, 0.05, "steel", 0.02, 0.4 + i * 0.065, 0.3, 0)), // the shutter
    block(0.8, 0.04, 0.16, "sal-light", 0.02, 0.32, 0.36, 0.008), move(SNOWY(1.1, 0.7, 0.85), 0.1, 0, 0),
    block(0.5, 0.03, 0.26, "pine-wood", 1.12, 0.3, 0.1, 0.008), ...[-0.16, 0.36].map((z) => block(0.5, 0.025, 0.09, "pine-wood", 1.12, 0.17, z, 0.006)), ...[0.95, 1.29].flatMap((x) => [beam([x, 0, -0.16], [x, 0.3, 0.14], 0.03, "sal"), beam([x, 0, 0.36], [x, 0.3, 0.06], 0.03, "sal")]), block(0.46, 0.03, 0.22, "snow", 1.12, 0.33, 0.1, 0.012),
  ]);
}

/** A stop sign, as Québec's are: ARRÊT, in white on a red octagon. */
export function stopSign(): Part[] {
  const plate = (r: number, t: number, colour: Colour) => move(turnX(prism(8, r, t, colour), Math.PI / 2), 0, 0.86, 0.02);
  // Letters of strokes, each [x0, y0, x1, y1] in a box 1 wide and 1.4 tall.
  const A = [[0, 0, 0.5, 1.4], [0.5, 1.4, 1, 0], [0.2, 0.5, 0.8, 0.5]], R = [[0, 0, 0, 1.4], [0, 1.4, 0.9, 1.4], [0.9, 1.4, 0.9, 0.75], [0.9, 0.75, 0, 0.75], [0.3, 0.75, 1, 0]];
  const E = [[0, 0, 0, 1.4], [0, 1.4, 0.9, 1.4], [0, 0.7, 0.7, 0.7], [0, 0, 0.9, 0], [0.1, 1.65, 0.45, 1.95], [0.45, 1.95, 0.8, 1.65]], T = [[0, 1.4, 1, 1.4], [0.5, 0, 0.5, 1.4]];
  const s = 0.062;
  const word = [A, R, R, E, T].flatMap((letter, i) => letter.map(([x0, y0, x1, y1]) => beam([-0.215 + i * 0.088 + x0 * s, 0.82 + y0 * s, 0.05], [-0.215 + i * 0.088 + x1 * s, 0.82 + y1 * s, 0.05], 0.014, "white")));
  return [block(0.04, 0.9, 0.03, "steel", 0, 0, 0, 0.005), plate(0.27, 0.015, "white"), move(plate(0.25, 0.02, "sign-red"), 0, 0, 0.002), ...word];
}

/** A child's snowman in a red tuque, with a carrot nose and stick arms. */
export function snowman(): Part[] {
  const ball = (r: number, y: number) => move(lathe([[r * 0.6, 0], [r * 0.95, r * 0.45], [r, r * 0.9], [r * 0.8, r * 1.45], [r * 0.35, r * 1.8], [0, r * 1.85]], 9, "snow"), 0, y, 0);
  return [ball(0.27, 0), ball(0.2, 0.42), ball(0.145, 0.73), ...[-0.05, 0.05].map((x) => block(0.025, 0.025, 0.02, "eye", x, 0.9, 0.125, 0.005)), move(turnX(prism(5, 0.022, 0.13, "persimmon", 0), Math.PI / 2), 0, 0.86, 0.12),
    ...[-1, 1].map((s) => beam([s * 0.17, 0.62, 0], [s * 0.42, 0.78, 0.04], 0.018, "bark")), ...[0.52, 0.61].map((y) => block(0.025, 0.025, 0.02, "eye", 0, y, 0.19, 0.005)), move(prism(9, 0.13, 0.13, "cloth-red", 0.06), 0, 0.96, 0), move(dome(0.04, 0.05, "white", 6, 2), 0, 1.08, 0)];
}

/** A canoe turned over on the bank for the winter, snow along its keel. */
export function canoe(): Part[] {
  const hullOf = (w: number, l: number, h: number, colour: Colour, y = 0) => hull([[-w, y, -l * 0.5], [w, y, -l * 0.5], [-w, y, l * 0.5], [w, y, l * 0.5], [0, y, -l], [0, y, l], [0, y + h, -l * 0.7], [0, y + h, l * 0.7]], colour);
  return [hullOf(0.17, 0.5, 0.2, "cloth-red", 0.08), hullOf(0.05, 0.36, 0.06, "snow", 0.23), ...[-0.25, 0.25].map((z) => block(0.44, 0.08, 0.06, "sal", 0, 0, z, 0.01))];
}

// Things carried.

/** A room key on a wooden tag. */
export const roomKey = (): Part[] => [...key("steel"), move(turnY(block(0.12, 0.025, 0.2, "pine-wood", 0, 0, 0, 0.01), 0.5), -0.16, 0, -0.14), block(0.012, 0.012, 0.1, "straw", -0.1, 0.012, -0.05, 0)];

/** A key lying down: a ring, a shank and two teeth. */
export function key(colour: Colour, s = 1): Part[] {
  return [...around(8, 0.07 * s, () => block(0.06 * s, 0.025, 0.022 * s, colour, 0, 0, 0, 0.004)), block(0.026 * s, 0.025, 0.24 * s, colour, 0, 0, 0.18 * s, 0.004), block(0.07 * s, 0.025, 0.025 * s, colour, 0.04 * s, 0, 0.28 * s, 0.003), block(0.05 * s, 0.025, 0.025 * s, colour, 0.035 * s, 0, 0.22 * s, 0.003)];
}

const SEAT = 0.21; // where a garden chair's seat is, for what's left on it

/** Mathieu's tuque, left on a chair: blue, with a white pompom. */
export function tuque(): Part[] {
  return [move(lathe([[0.12, 0], [0.13, 0.05], [0.12, 0.06], [0.1, 0.13], [0.04, 0.17], [0, 0.175]], 10, "royal-blue"), 0, SEAT, 0.1), move(lathe([[0.135, 0], [0.135, 0.045]], 10, "mid-blue"), 0, SEAT, 0.1), move(dome(0.045, 0.06, "white", 7, 3), 0, SEAT + 0.16, 0.1)];
}

/** A maple sugar leaf in its wax paper. */
export function mapleCandy(): Part[] {
  const leaf = [0, 0.9, -0.9, 1.75, -1.75].map((a, i) => move(turnY(hull([[-0.045, 0, 0], [0.045, 0, 0], [0, 0, 0.17 - Math.min(i, 3) * 0.015], [-0.045, 0.035, 0], [0.045, 0.035, 0], [0, 0.035, 0.17 - Math.min(i, 3) * 0.015]], "crust"), a), 0, 0.012, 0));
  return [block(0.36, 0.012, 0.36, "clapboard", 0, 0, 0.02, 0.004), ...leaf, block(0.022, 0.03, 0.12, "crust", 0, 0.012, -0.07, 0.004)];
}

/** A carton of milk. */
export const milk = (): Part[] => [block(0.18, 0.28, 0.18, "white", 0, 0, 0, 0.01), block(0.184, 0.09, 0.184, "mid-blue", 0, 0.08, 0, 0.01), move(gable(0.18, 0.18, 0.09, "white"), 0, 0.28, 0), block(0.18, 0.05, 0.015, "white", 0, 0.35, 0, 0.003)];
