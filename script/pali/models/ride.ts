// The underground rollercoaster (pure): its cars, as drawn (a yellow lemon
// with a red-edged seat and a green windscreen; lying back, a yellow
// half-moon), the car behind with a mat, a stuffed bunny and a blanket, the
// egg a merveille comes in, and what the train cooks. A car's front is
// towards +z, its rails under y = 0.
import { around, beam, block, dome, hull, lathe, move, prism, scale, standing, turnX, turnY, turnZ, type Part, type Vec3 } from "./geometry.ts";
import type { Colour } from "./palette.ts";

type Side = 1 | -1;
const both = (make: (s: Side) => Part[]): Part[] => [...make(1), ...make(-1)];
const ball = (r: number, colour: Colour, x = 0, y = 0, z = 0, tall = 1, n = 14, steps = 8): Part =>
  move(lathe(Array.from({ length: steps + 1 }, (_, i) => [Math.sin((i / steps) * Math.PI) * r, -Math.cos((i / steps) * Math.PI) * r * tall] as const), n, colour), x, y, z);
const bead = (r: number, colour: Colour, x: number, y: number, z: number): Part => ball(r, colour, x, y, z, 1, 8, 5);
const rod = (r: number, h: number, colour: Colour, x = 0, y = 0, z = 0, top = r): Part => move(prism(14, r, h, colour, top), x, y, z);
/** A ring of beams through +points+, closed. */
const edging = (points: readonly Vec3[], thick: number, colour: Colour): Part[] => points.map((p, i) => beam(p, points[(i + 1) % points.length], thick, colour));

const wheels = (z: number): Part[] => both((s) => [-1, 1].map((e) => move(turnZ(prism(12, 0.1, 0.06, "flag-red"), Math.PI / 2), s * 0.32 + 0.03, 0.1, e * z)));
/** The bottom of a car: a bowl, longer than it's wide, flat on top. */
const hullOf = (wide: number, long: number, high: number): Part => move(scale(lathe([[0.3, 0], [0.7, 0.06], [0.92, 0.4], [1, 1]], 18, "flag-yellow"), wide, high, long), 0, 0.09, 0);

/** Sitting up: round behind you and before you, open over your lap. */
export function car(): Part[] {
  const rim = 0.43;
  const seat: Vec3[] = [[0.36, rim + 0.03, -0.17], [0.39, rim, 0.05], [0.3, rim + 0.1, 0.3], [-0.3, rim + 0.1, 0.3], [-0.39, rim, 0.05], [-0.36, rim + 0.03, -0.17]];
  return [
    hullOf(0.46, 0.8, 0.34), ...wheels(0.42),
    move(scale(ball(0.3, "flag-yellow"), 1.38, 0.62, 1.15), 0, 0.42, 0.46), // the nose
    move(scale(ball(0.3, "flag-yellow"), 1.36, 1.12, 0.85), 0, 0.5, -0.46), // the back of the seat
    block(0.6, 0.03, 0.5, "cloth-maroon", 0, rim - 0.02, 0.03, 0.01),
    move(turnX(block(0.52, 0.34, 0.05, "cloth-red", 0, 0, 0, 0.02), -0.18), 0, rim, -0.19),
    ...edging(seat, 0.05, "flag-red"),
    hull([[-0.28, rim + 0.1, 0.33], [0.28, rim + 0.1, 0.33], [-0.18, rim + 0.38, 0.2], [0.18, rim + 0.38, 0.2], [-0.27, rim + 0.1, 0.29], [0.27, rim + 0.1, 0.29]], "flag-green"),
    ...both((s) => [bead(0.055, "cream", s * 0.2, 0.4, 0.78)]),
  ];
}

/** Lying back: a low half-moon with a pillow. */
export function carReclined(): Part[] {
  const rim = 0.33;
  const edge = Array.from({ length: 14 }, (_, i): Vec3 => { const a = (i / 14) * Math.PI * 2; return [Math.sin(a) * 0.44, rim + 0.1 * Math.cos(a) ** 2, Math.cos(a) * 0.86]; });
  return [
    hullOf(0.48, 0.92, 0.23), ...wheels(0.45), ...edging(edge, 0.06, "flag-red"),
    ...both((e) => [move(scale(ball(0.22, "flag-yellow"), 1.55, 0.5, 0.75), 0, rim + 0.02, e * 0.8)]),
    block(0.62, 0.05, 1.3, "cloth-maroon", 0, rim - 0.01, 0, 0.02),
    block(0.46, 0.1, 0.24, "cream", 0, rim + 0.03, -0.5, 0.045),
    hull([[-0.26, rim, 0.72], [0.26, rim, 0.72], [-0.16, rim + 0.24, 0.62], [0.16, rim + 0.24, 0.62], [-0.25, rim, 0.67], [0.25, rim, 0.67]], "flag-green"),
    ...both((s) => [bead(0.05, "cream", s * 0.2, 0.3, 0.9)]),
  ];
}

/** The car behind: low sides, a mat and a pillow, and a string of lamps over it. */
export function sleeper(): Part[] {
  const rim = 0.36, high = 1.12;
  const edge: Vec3[] = [[0.5, rim, -0.7], [0.5, rim, 0.7], [0.3, rim + 0.06, 0.86], [-0.3, rim + 0.06, 0.86], [-0.5, rim, 0.7], [-0.5, rim, -0.7], [-0.3, rim + 0.06, -0.86], [0.3, rim + 0.06, -0.86]];
  const lamp = (t: number): Vec3 => [0, high - Math.sin(t * Math.PI) * 0.12, -0.78 + t * 1.56];
  return [
    block(1.0, 0.28, 1.56, "flag-yellow", 0, 0.09, 0, 0.12), ...both((e) => [move(scale(ball(0.24, "flag-yellow"), 1.7, 0.62, 0.8), 0, 0.24, e * 0.72)]), ...wheels(0.45),
    ...edging(edge, 0.06, "flag-red"),
    block(0.82, 0.06, 1.36, "lilac", 0, rim - 0.03, 0, 0.03), block(0.5, 0.1, 0.26, "white", 0, rim + 0.02, -0.48, 0.045),
    ...both((e) => [beam([0, 0.3, e * 0.86], [0, high, e * 0.8], 0.04, "flag-red")]),
    ...Array.from({ length: 6 }, (_, i) => beam(lamp(i / 6), lamp((i + 1) / 6), 0.012, "timber")),
    ...[1, 2, 3, 4, 5].map((i) => { const [x, y, z] = lamp(i / 6); return bead(0.04, (["flame", "blossom", "mint", "wisp-blue", "flame"] as const)[i - 1], x, y - 0.045, z); }),
  ];
}

/** A stuffed bunny, soft and a little lopsided, with button eyes and a stitched nose. */
export function plush(): Part[] {
  const fur: Colour = "blossom";
  const limb = (x: number, y: number, z: number, lean: number, long = 1.5) => move(turnZ(ball(0.06, fur, 0, 0, 0, long, 10, 6), lean), x, y, z);
  return standing([
    ball(0.15, fur, 0, 0.17, 0, 1.08), ball(0.1, "cream", 0, 0.15, 0.065, 1.05), ball(0.145, fur, 0, 0.42, 0.01, 0.92),
    limb(-0.16, 0.22, 0.03, -0.7), limb(0.16, 0.22, 0.03, 0.7), ...both((s) => [move(scale(ball(0.07, fur), 1, 0.85, 1.4), s * 0.09, 0.06, 0.11), bead(0.034, "mint", s * 0.09, 0.06, 0.195)]),
    move(turnZ(scale(ball(0.06, fur, 0, 0.13, 0, 2.3, 10, 6), 1, 1, 0.55), 0.18), -0.06, 0.5, 0), move(turnZ(scale(ball(0.034, "mint", 0, 0.12, 0, 3, 8, 6), 1, 1, 0.5), 0.18), -0.06, 0.5, 0.026),
    move(turnZ(scale(ball(0.06, fur, 0, 0.1, 0, 2, 10, 6), 1, 1, 0.55), -1.9), 0.09, 0.55, 0),
    ...both((s) => [move(turnX(prism(10, 0.021, 0.014, "timber"), Math.PI / 2), s * 0.055, 0.44, 0.137)]), bead(0.02, "cloth-rose", 0, 0.4, 0.15),
    ...both((s) => [beam([0, 0.385, 0.146], [s * 0.028, 0.37, 0.138], 0.008, "cloth-rose"), bead(0.024, "ear-pink", s * 0.1, 0.395, 0.105)]),
    ...both((s) => [move(turnZ(hull([[0, 0, 0.012], [0, 0, -0.012], [0.075, 0.035, 0], [0.075, -0.035, 0]], "mint"), s > 0 ? 0 : Math.PI), 0, 0.305, 0.125)]), bead(0.018, "flame", 0, 0.305, 0.135),
  ]);
}

/** A patchwork blanket over someone lying along z, its top end folded back. */
export function blanket(): Part[] {
  const patches: Colour[] = ["mint", "blossom", "lilac", "cream", "dusk-blue"];
  const over = (x: number) => 0.2 * Math.cos((x / 0.84) * Math.PI) + 0.02; // it lies over a body
  const cells = [-2, -1, 0, 1, 2].flatMap((i) => [0, 1, 2, 3, 4].map((k) => {
    const x = i * 0.165, z = -0.2 + k * 0.17, w = 0.0825, d = 0.085;
    const at = (a: number, b: number, lift: number): Vec3 => [x + a * w, Math.max(0, over(x + a * w)) + lift, z + b * d];
    return hull([at(-1, -1, 0), at(1, -1, 0), at(1, 1, 0), at(-1, 1, 0), at(-1, -1, 0.03), at(1, -1, 0.03), at(1, 1, 0.03), at(-1, 1, 0.03)], patches[(i + 2 + k * 2) % patches.length]);
  }));
  const fold = [-2, -1, 0, 1, 2].map((i) => { const x = i * 0.165; return beam([x - 0.0825, Math.max(0, over(x - 0.0825)) + 0.035, -0.3], [x + 0.0825, Math.max(0, over(x + 0.0825)) + 0.035, -0.3], 0.06, "white"); });
  return [...cells, ...fold];
}

/** The bunny tucked up on its folded blanket: the picture on the button. */
const nap = (): Part[] => standing([
  block(0.86, 0.09, 0.62, "mint", 0, 0, 0, 0.04), block(0.84, 0.08, 0.6, "lilac", 0, 0.085, 0, 0.035), block(0.82, 0.08, 0.58, "dusk-blue", 0, 0.16, 0, 0.035),
  ...plush().map((p) => move(scale(p, 0.95, 0.95, 0.95), 0, 0.235, 0.02)),
]);

/** The egg a merveille comes in: stars on it. */
export function egg(): Part[] {
  const shell = lathe([[0.06, 0], [0.2, 0.05], [0.28, 0.2], [0.27, 0.34], [0.2, 0.5], [0.1, 0.6], [0, 0.63]], 18, "dusk-blue");
  const star = (a: number, y: number, r: number, c: Colour, s: number): Part[] => [0, 1].map((k) => move(turnY(turnZ(block(s, s, 0.02, c, 0, -s / 2, 0, 0.004), (k * Math.PI) / 4), a), Math.sin(a) * r, y, Math.cos(a) * r));
  return [shell, rod(0.285, 0.05, "gold", 0, 0.24), ...[0, 1.25, 2.5, 3.75, 5].flatMap((a) => star(a, 0.4, 0.247, "flame", 0.09)), ...[0.6, 1.9, 3.1, 4.4, 5.6].flatMap((a) => star(a, 0.14, 0.245, "blossom", 0.075))];
}

// What the train cooks (the words' own pictures do for the rest: pizza, soup, apples).

const plate = (): Part[] => [lathe([[0.22, 0], [0.4, 0.05], [0.42, 0.055]], 20, "white"), rod(0.3, 0.012, "pale-blue", 0, 0.046)];
const cooked: Record<string, () => Part[]> = {
  omelette: () => [...plate(), move(scale(ball(0.27, "flame", 0, 0, 0, 0.42), 1.15, 1, 0.72), 0, 0.12, 0), ...[[-0.14, 0.04], [0.02, 0.08], [0.15, -0.02], [0.05, -0.08]].map(([x, z]) => block(0.03, 0.012, 0.03, "leaf", x, 0.222, z, 0.003)), bead(0.05, "sign-red", 0.3, 0.09, 0.1), bead(0.05, "sign-red", 0.27, 0.09, -0.06)],
  crepe: () => [...plate(), ...[0, 1, 2].map((i) => move(turnY(hull([[0, 0, 0], [0.34, 0, 0.13], [0.34, 0, -0.13], [0.36, 0, 0], [0, 0.03, 0], [0.34, 0.035, 0.13], [0.34, 0.035, -0.13], [0.36, 0.035, 0]], i % 2 ? "bunny-gold" : "crust"), 0.5 + i * 0.75), -0.14 + i * 0.05, 0.06 + i * 0.034, 0.12 - i * 0.02)), ...[0, 1, 2, 3].map((i) => beam([-0.12 + i * 0.07, 0.17, 0.14 - i * 0.04], [-0.02 + i * 0.07, 0.17, -0.12 + i * 0.02], 0.02, "bark")), bead(0.05, "flag-red", 0.02, 0.2, 0.02)],
  pates: () => [lathe([[0.16, 0], [0.18, 0.03], [0.34, 0.14], [0.38, 0.22]], 18, "mid-blue"), ...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = 0.08 + (i % 4) * 0.055; return beam([Math.sin(a) * r, 0.21 + (i % 3) * 0.02, Math.cos(a) * r], [Math.sin(a + 1.5) * (r + 0.05), 0.225 + (i % 3) * 0.02, Math.cos(a + 1.5) * (r + 0.05)], 0.036, "cheese"); }), move(dome(0.17, 0.09, "sign-red", 12, 3), 0, 0.25, 0), ...[[-0.06, 0.04], [0.07, 0.02], [0, -0.07]].map(([x, z]) => bead(0.055, "bark", x, 0.33, z)), block(0.05, 0.02, 0.05, "leaf-light", 0.02, 0.37, 0.06, 0.004)],
  sandwich: () => { const slice = (y: number, h: number, c: Colour, g = 0) => hull([[-0.34 - g, y, -0.2 - g], [0.34 + g, y, -0.2 - g], [0, y, 0.3 + g], [-0.34 - g, y + h, -0.2 - g], [0.34 + g, y + h, -0.2 - g], [0, y + h, 0.3 + g]], c); return [slice(0, 0.09, "crust"), slice(0.085, 0.035, "leaf-light", 0.03), slice(0.115, 0.04, "sign-red", 0.005), slice(0.15, 0.03, "cheese", 0.02), slice(0.175, 0.09, "crust"), rod(0.012, 0.22, "straw", 0, 0.22, 0), bead(0.04, "leaf", 0, 0.44, 0)]; },
  riz: () => [lathe([[0.14, 0], [0.16, 0.05], [0.3, 0.16], [0.34, 0.3]], 18, "ruby"), move(dome(0.31, 0.17, "rice-white", 16, 5), 0, 0.29, 0), ...both((s) => [beam([0.02 + s * 0.03, 0.5, 0.16], [0.5 + s * 0.02, 0.4, 0.05], 0.022, "wood-slat")]), ...[[0, 0.08], [-0.1, 0], [0.08, -0.06], [-0.03, -0.1]].map(([x, z]) => bead(0.02, "timber", x, 0.445, z))],
  hamburger: () => [rod(0.28, 0.09, "crust", 0, 0, 0, 0.29), rod(0.31, 0.03, "leaf-light", 0, 0.085, 0, 0.32), rod(0.29, 0.08, "bark", 0, 0.112), block(0.44, 0.02, 0.44, "cheese", 0, 0.19, 0, 0.004), rod(0.28, 0.035, "sign-red", 0, 0.205), move(dome(0.3, 0.2, "crust", 16, 5), 0, 0.238, 0), ...[[0, 0], [0.12, 0.06], [-0.1, 0.09], [0.02, -0.13], [-0.13, -0.05], [0.09, 0.16]].map(([x, z]) => bead(0.02, "cream", x, 0.236 + 0.2 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.09)), z))],
  glace: () => [lathe([[0.02, 0], [0.17, 0.42], [0.18, 0.46]], 12, "crust"), ball(0.19, "blossom", 0, 0.54, 0, 0.95), ball(0.16, "mint", 0, 0.77, 0, 0.95), ball(0.13, "cream", 0, 0.96, 0, 0.95), bead(0.045, "ruby", 0.02, 1.1, 0.02)],
  popcorn: () => [hull([[-0.2, 0, -0.2], [0.2, 0, -0.2], [0.2, 0, 0.2], [-0.2, 0, 0.2], [-0.28, 0.5, -0.28], [0.28, 0.5, -0.28], [0.28, 0.5, 0.28], [-0.28, 0.5, 0.28]], "white"), ...[-0.13, 0, 0.13].flatMap((x) => [0, 1].map((k) => { const p = hull([[x * 0.9 - 0.03, 0.01, 0.206], [x * 0.9 + 0.03, 0.01, 0.206], [x * 1.25 - 0.04, 0.49, 0.284], [x * 1.25 + 0.04, 0.49, 0.284], [x, 0.25, 0.2]], "flag-red"); return k ? turnY(p, Math.PI / 2) : p; })), ...Array.from({ length: 18 }, (_, i) => { const a = i * 2.4, r = 0.055 * Math.sqrt(i); return bead(0.072, i % 4 ? "cream" : "flame", Math.sin(a) * r, 0.55 + (0.24 - r) * 0.5, Math.cos(a) * r); })],
  yaourt: () => [rod(0.17, 0.3, "white", 0, 0, 0, 0.21), rod(0.195, 0.1, "blossom", 0, 0.1, 0, 0.206), move(dome(0.195, 0.07, "cream", 14, 3), 0, 0.3, 0), bead(0.055, "flag-red", 0.05, 0.38, 0.05), bead(0.04, "indigo", -0.07, 0.37, 0.02), beam([-0.02, 0.33, -0.06], [-0.18, 0.62, -0.16], 0.03, "steel")],
  repas: () => [...plate(), move(dome(0.32, 0.29, "roof-silver", 18, 6), 0, 0.055, 0), rod(0.33, 0.03, "steel", 0, 0.05), rod(0.03, 0.04, "steel", 0, 0.335), bead(0.05, "gold", 0, 0.41, 0)],
  gouter: () => [block(0.44, 0.44, 0.26, "bunny-gold", 0, 0, 0, 0.03), hull([[-0.2, 0.43, -0.11], [0.2, 0.43, -0.11], [0.2, 0.43, 0.11], [-0.2, 0.43, 0.11], [-0.2, 0.58, 0], [0.2, 0.58, 0.001]], "crust"), ...[0, 1].map((k) => move(turnZ(block(0.17, 0.17, 0.02, "flag-red", 0, -0.085, 0, 0.005), (k * Math.PI) / 4), 0, 0.22, 0.135)), move(turnX(prism(12, 0.05, 0.02, "cream"), Math.PI / 2), 0, 0.22, 0.145)],
};

/** Everything of the ride's, by its file's name (public/pali/assets/ride). */
export const RIDE: Readonly<Record<string, () => Part[]>> = {
  voiture: car, "voiture-allongee": carReclined, "wagon-lit": sleeper, doudou: plush, couverture: blanket, sieste: nap, oeuf: egg, ...cooked,
};
