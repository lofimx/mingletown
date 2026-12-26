// The sewers under Insomnia (pure): where the underground rollercoaster
// stops. Lilac bricks, copper pipes, red rails, and the manholes above with
// their bright tiles. (The cars themselves: ../ride.ts.)
import { around, beam, block, hull, lathe, move, prism, scale, turnX, turnY, turnZ, type Ground, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import { car } from "../ride.ts";
import { plain } from "./ground.ts";

const TURN = Math.PI / 2;

export const ground: Record<string, () => Part[] | Ground> = {
  "ground/sewer": () => [...plainTile("lilac"), ...[-0.25, 0.25].map((z) => block(0.96, 0.005, 0.014, "lilac-dark", 0, -0.003, z, 0)), block(0.014, 0.005, 0.24, "lilac-dark", 0.1, -0.003, 0, 0), block(0.014, 0.005, 0.22, "lilac-dark", -0.24, -0.003, 0.37, 0)], // bricks
  // The tiles round a manhole: impossible to miss.
  "ground/manhole-ring": () => [...plainTile("flame"), ...[[-0.25, -0.25], [0.25, 0.25]].map(([x, z]) => block(0.44, 0.012, 0.44, "mane-pink", x, -0.006, z, 0.01)), ...[[0.25, -0.25], [-0.25, 0.25]].map(([x, z]) => block(0.44, 0.012, 0.44, "cream", x, -0.006, z, 0.01))],
  "ground/tunnel": () => plain("cave", block(0.2, 0.01, 0.12, "cave-light", 0.2, -0.003, 0.25, 0.004), block(0.14, 0.01, 0.16, "cave-light", -0.25, -0.003, -0.2, 0.004)),
};

function plainTile(colour: Colour): Part[] {
  const tile = plain(colour);
  return Array.isArray(tile) ? tile : [...tile.body, ...tile.scatter];
}

/** A cover on the ground, half open, light coming up round it. */
export function manhole(): Part[] {
  return [
    prism(20, 0.42, 0.03, "steel-dark"), move(prism(20, 0.35, 0.012, "wisp-pale"), 0, 0.026, 0), move(prism(20, 0.3, 0.012, "shadow-1"), 0, 0.03, 0),
    ...[ -0.09, 0.09 ].map((x) => move(beam([x, 0, -0.18], [x, 0.02, 0.2], 0.03, "steel"), 0, 0.035, 0)), ...[-0.1, 0.02, 0.14].map((z) => beam([-0.09, 0.05, z], [0.09, 0.05, z], 0.026, "steel")),
    ...[move(turnX(prism(20, 0.36, 0.05, "mid-blue"), -1.1), 0, 0.33, -0.36), move(turnX(prism(20, 0.28, 0.02, "dusk-blue"), -1.1), 0, 0.345, -0.315), ...[0, 1, 2, 3].map((i) => move(turnX(move(turnY(block(0.42, 0.012, 0.05, "flame", 0, 0, 0, 0.004), (i * Math.PI) / 4), 0, 0.02, 0), -1.1), 0, 0.35, -0.305))],
  ];
}

/** Rungs up a shaft of light. */
export const ladder = (): Part[] => [
  ...[-0.2, 0.2].map((x) => beam([x, 0, -0.3], [x, 1.75, -0.38], 0.06, "horn-gold")), ...[0.2, 0.45, 0.7, 0.95, 1.2, 1.45, 1.7].map((y) => beam([-0.2, y, -0.3 - y * 0.045], [0.2, y, -0.3 - y * 0.045], 0.045, "horn-gold")),
  move(prism(16, 0.44, 0.012, "wisp-pale"), 0, 0.002, 0), move(prism(16, 0.3, 0.012, "white"), 0, 0.008, 0),
];

/** A wall of rounded bricks, taller than you. */
export function wall(): Part[] {
  const rows = [0, 1, 2, 3, 4];
  return [block(0.94, 1.3, 0.94, "shadow-2", 0, 0, 0, 0.02), ...rows.flatMap((r) => [0, 1].map((i) => block(r % 2 ? 0.48 : i ? 0.3 : 0.66, 0.235, 0.99, (["lilac-dark", "lilac", "lilac-dark"] as const)[(r + i) % 3], r % 2 ? -0.25 + i * 0.5 : i ? 0.345 : -0.16, r * 0.262, 0, 0.03))), block(1, 0.08, 1, "lilac", 0, 1.3, 0, 0.03)];
}

/** A copper pipe out of the wall, dripping. */
export const pipe = (): Part[] => [
  move(turnX(prism(14, 0.3, 0.7, "ochre"), TURN), 0, 0.5, -0.45), move(turnX(prism(14, 0.35, 0.1, "bronze"), TURN), 0, 0.5, 0.2), move(turnX(prism(14, 0.25, 0.02, "shadow-1"), TURN), 0, 0.5, 0.29),
  hull([[-0.14, 0.3, 0.28], [0.14, 0.3, 0.28], [-0.16, 0, 0.38], [0.16, 0, 0.38], [-0.1, 0, 0.3], [0.1, 0, 0.3]], "stream-blue"), move(scale(prism(16, 0.3, 0.012, "stream-blue"), 1.2, 1, 0.8), 0, 0.001, 0.3), ...around(6, 0.33, () => block(0.05, 0.05, 0.05, "horn-gold", 0, 0, 0, 0.01)).map((p) => move(turnX(p, TURN), 0, 0.5, 0.3)),
];

/** A length of the red track, along z, its ties not quite even. */
export const track = (): Part[] => [
  ...[-0.32, 0.32].map((x) => beam([x, 0.1, -0.5], [x, 0.1, 0.5], 0.07, "flag-red")),
  ...([[-0.37, 0.04], [-0.12, -0.05], [0.14, 0.03], [0.38, -0.03]] as const).map(([z, lean], i) => move(turnY(block(0.86, 0.06, 0.1, i % 2 ? "cloth-red" : "sign-red", 0, 0, 0, 0.012), lean), 0, 0.02, z)),
];

/** The front car waiting on its rails. */
export const train = (): Part[] => [...track(), ...car().map((p) => move(p, 0, 0.12, 0))];

/** A lamp on the wall, a little star in it. */
export const lamp = (): Part[] => [prism(8, 0.09, 0.08, "timber"), beam([0, 0.05, 0], [0, 1.0, 0], 0.05, "timber"), move(lathe([[0.05, 0], [0.16, 0.08], [0.17, 0.2], [0.07, 0.3], [0, 0.31]], 10, "flame"), 0, 0.98, 0), move(prism(10, 0.1, 0.05, "flag-red", 0.03), 0, 1.27, 0)];

const BOW: Colour = "mane-pink";
/** A rubber duck that floated down here, and likes it. */
export const duck = (): Part[] => [
  move(scale(lathe([[0.1, 0], [0.24, 0.07], [0.27, 0.17], [0.16, 0.27], [0, 0.29]], 14, "flag-yellow"), 1, 1, 1.25), 0, 0, 0), move(lathe([[0.05, 0], [0.15, 0.07], [0.16, 0.17], [0.08, 0.28], [0, 0.29]], 12, "flag-yellow"), 0, 0.22, 0.14),
  hull([[-0.07, 0.36, 0.27], [0.07, 0.36, 0.27], [-0.05, 0.34, 0.4], [0.05, 0.34, 0.4], [0, 0.4, 0.28], [0, 0.32, 0.28]], "carrot"), ...[-0.07, 0.07].map((x) => block(0.035, 0.04, 0.02, "eye", x, 0.4, 0.275, 0.008)),
  hull([[-0.03, 0.2, -0.3], [0.03, 0.2, -0.3], [0, 0.3, -0.42], [-0.09, 0.13, -0.24], [0.09, 0.13, -0.24]], "flag-yellow"), ...[-1, 1].map((s) => move(turnZ(hull([[0, 0, 0.02], [0, 0, -0.02], [0.1, 0.05, 0], [0.1, -0.05, 0]], BOW), s > 0 ? 0 : Math.PI), 0, 0.53, 0.12)),
];
