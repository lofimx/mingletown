// Pictures of everyday words (pure): what's shown in the window beside
// whoever says one (app/frontend/pali/core/pictures.json says which words
// have one, plans/2026-12-26-3-pictures.md). Each is a thing by itself, any
// size (it's framed to fit), facing +z, plain enough to know at a glance.
import { around, beam, block, dome, hull, lathe, move, prism, scale, standing, turnX, turnY, turnZ, type Part, type Vec3 } from "./geometry.ts";
import type { Colour } from "./palette.ts";

const TURN = Math.PI / 2;

/** A ball round a point; +tall+ stretches it. */
const ball = (r: number, colour: Colour, x = 0, y = 0, z = 0, tall = 1): Part =>
  move(lathe(Array.from({ length: 9 }, (_, i) => [Math.sin((i / 8) * Math.PI) * r, -Math.cos((i / 8) * Math.PI) * r * tall] as const), 14, colour), x, y, z);
/** A round slab facing you, its middle at (x, y). */
const disc = (r: number, d: number, colour: Colour, x = 0, y = 0, z = 0, n = 20): Part => move(turnX(prism(n, r, d, colour), TURN), x, y, z - d / 2);
/** A flat convex shape facing you. */
const slab = (points: readonly (readonly [number, number])[], d: number, colour: Colour, z = 0): Part => hull(points.flatMap(([x, y]) => [[x, y, z - d / 2], [x, y, z + d / 2]] as Vec3[]), colour);
const rod = (r: number, h: number, colour: Colour, x = 0, y = 0, z = 0, top = r): Part => move(prism(12, r, h, colour, top), x, y, z);
const both = (make: (side: 1 | -1) => Part[]): Part[] => [...make(1), ...make(-1)];
/** A hoop facing you, its middle at (x, y). */
const hoop = (r: number, thick: number, colour: Colour, x = 0, y = 0, z = 0, n = 14): Part[] => {
  const at = (i: number): Vec3 => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r, z];
  return Array.from({ length: n }, (_, i) => beam(at(i), at(i + 1), thick, colour));
};
const eyes = (x: number, y: number, z: number, r = 0.035): Part[] => both((s) => [ball(r, "eye", s * x, y, z)]);

// Food.

const stalk = (y: number): Part => beam([0, y, 0], [0.03, y + 0.14, 0], 0.03, "bark");
const leaf = (x: number, y: number, colour: Colour = "leaf-light"): Part => move(turnZ(hull([[0, 0, 0], [0.1, 0.05, 0.05], [0.1, 0.05, -0.05], [0.22, 0.02, 0], [0.1, 0.07, 0]], colour), 0.4), x, y, 0);
const fruit = (colour: Colour, profile: readonly (readonly [number, number])[]): Part[] => [lathe(profile, 14, colour), stalk(profile[profile.length - 1][1] - 0.03), leaf(0.02, profile[profile.length - 1][1] + 0.05)];
const glassOf = (colour: Colour): Part[] => [lathe([[0.14, 0], [0.15, 0.03], [0.19, 0.42], [0.19, 0.44]], 14, "ice"), rod(0.195, 0.27, colour, 0, 0.05, 0, 0.2), beam([0.04, 0.1, 0], [0.2, 0.62, 0], 0.03, "flag-red")];
const bowlOf = (inside: Colour, bits: Colour): Part[] => [lathe([[0.16, 0], [0.18, 0.03], [0.32, 0.16], [0.38, 0.28]], 16, "mid-blue"), rod(0.35, 0.03, inside, 0, 0.255), ...around(5, 0.2, () => ball(0.05, bits, 0, 0.29, 0))];

const food: Record<string, () => Part[]> = {
  pomme: () => fruit("flag-red", [[0.1, 0], [0.24, 0.06], [0.3, 0.24], [0.25, 0.39], [0.14, 0.45], [0.05, 0.46]]),
  poire: () => fruit("rice", [[0.1, 0], [0.24, 0.07], [0.27, 0.2], [0.2, 0.36], [0.12, 0.5], [0.05, 0.56]]),
  orange: () => [ball(0.28, "carrot", 0, 0.28), rod(0.04, 0.03, "leaf", 0, 0.55), leaf(0.02, 0.56)],
  citron: () => [turnZ(ball(0.2, "flag-yellow", 0, 0, 0, 1.35), 1.2), move(turnZ(rod(0.07, 0.12, "flag-yellow", 0, 0.22, 0, 0.03), 1.2), 0, 0, 0), leaf(-0.05, 0.18)],
  banane: () => Array.from({ length: 7 }, (_, i) => { const a = -1.15 + i * 0.36, at = (t: number): Vec3 => [Math.sin(t) * 0.42, 0.42 - Math.cos(t) * 0.42, 0]; return beam(at(a), at(a + 0.4), i === 0 || i === 6 ? 0.08 : 0.14, i === 0 ? "bark" : "flag-yellow"); }),
  fraise: () => [lathe([[0.02, 0], [0.14, 0.14], [0.24, 0.34], [0.2, 0.46], [0.05, 0.48]], 12, "flag-red"), ...around(6, 0.03, () => turnX(block(0.08, 0.02, 0.18, "leaf-light", 0, 0.47, 0.08, 0.005), 0)), ...[0, 1, 2, 3, 4, 5, 6].map((i) => ball(0.018, "flame", Math.sin(i * 0.9) * 0.2, 0.3 + (i % 3) * 0.05, Math.cos(i * 0.9) * 0.2)), stalk(0.46)],
  cerise: () => [ball(0.16, "ruby", -0.17, 0.16), ball(0.16, "ruby", 0.17, 0.16, 0.04), beam([-0.17, 0.3, 0], [0.05, 0.66, 0], 0.025, "leaf"), beam([0.17, 0.3, 0.04], [0.05, 0.66, 0], 0.025, "leaf"), leaf(0.05, 0.62)],
  raisin: () => [...[[4, 0.56], [4, 0.44], [3, 0.32], [2, 0.2], [1, 0.09]].flatMap(([n, y]) => around(n, n > 1 ? 0.05 * n - 0.02 : 0, () => ball(0.1, "aubergine", 0, y, 0), y * 9)), stalk(0.62), leaf(0.02, 0.68)],
  tomate: () => [lathe([[0.1, 0], [0.26, 0.05], [0.31, 0.2], [0.24, 0.36], [0.08, 0.38]], 14, "sign-red"), ...around(5, 0.06, () => block(0.05, 0.02, 0.14, "leaf", 0, 0.375, 0.02, 0.004)), rod(0.02, 0.07, "leaf", 0, 0.38)],
  salade: () => [ball(0.16, "rice", 0, 0.22), ...[0, 1, 2].flatMap((k) => around(6, 0.12 + k * 0.05, () => move(turnX(block(0.24, 0.24 - k * 0.03, 0.03, k % 2 ? "leaf-light" : "rice", 0, 0, 0, 0.012), 0.25 + k * 0.35), 0, 0.04, 0), k * 0.5))],
  oignon: () => [lathe([[0.06, 0], [0.2, 0.05], [0.28, 0.2], [0.2, 0.34], [0.06, 0.44], [0.02, 0.56]], 12, "ochre")],
  oeuf: () => [lathe([[0.05, 0], [0.18, 0.05], [0.24, 0.2], [0.2, 0.38], [0.1, 0.51], [0, 0.55]], 14, "cloth-cream")],
  pain: () => [scale(ball(0.2, "crust", 0, 0.2, 0, 0.8), 2, 1, 1), ...[-0.2, 0, 0.2].map((x) => move(turnY(block(0.05, 0.03, 0.22, "cloth-cream", 0, 0.345, 0, 0.01), 0.4), x, 0, 0))],
  beurre: () => [block(0.7, 0.04, 0.44, "white"), block(0.5, 0.18, 0.26, "flag-yellow", 0, 0.04, 0, 0.02), block(0.06, 0.182, 0.262, "cream", 0.14, 0.04, 0, 0)],
  gateau: () => [rod(0.36, 0.2, "bark"), rod(0.365, 0.06, "mane-pink", 0, 0.18), rod(0.24, 0.16, "bark", 0, 0.24), rod(0.245, 0.06, "mane-pink", 0, 0.37), ...around(5, 0.14, () => rod(0.018, 0.13, "mid-blue", 0, 0.42)), ...around(5, 0.14, () => ball(0.025, "flame", 0, 0.58, 0, 1.6)), ...around(8, 0.3, () => ball(0.035, "ruby", 0, 0.26, 0))],
  biscuit: () => [disc(0.34, 0.09, "crust", 0, 0.34, 0, 14), ...[[-0.15, 0.45], [0.12, 0.5], [0.2, 0.28], [-0.05, 0.3], [-0.2, 0.22], [0.05, 0.12]].map(([x, y]) => ball(0.045, "bark", x, y, 0.045))],
  bonbon: () => [ball(0.2, "flag-red", 0, 0.24), ...[-0.1, 0.1].map((x) => move(turnZ(prism(14, 0.178, 0.05, "white"), TURN), x + 0.025, 0.24, 0)), ...both((s) => [move(turnZ(prism(8, 0.05, 0.2, "flag-red", 0.17), -s * TURN), s * 0.17, 0.24, 0)])],
  chocolat: () => [block(0.6, 0.72, 0.07, "bark", 0, 0, 0, 0.02), ...[0, 1, 2].flatMap((x) => [0, 1, 2, 3].map((y) => block(0.16, 0.14, 0.05, "leather", -0.19 + x * 0.19, 0.03 + y * 0.17, 0.045, 0.02))), block(0.64, 0.3, 0.1, "flag-red", 0, 0, 0, 0.01)],
  pizza: () => [slab([[0, 0], [-0.32, 0.7], [0, 0.78], [0.32, 0.7]], 0.05, "cheese"), beam([-0.33, 0.71, 0], [0, 0.8, 0], 0.1, "crust"), beam([0, 0.8, 0], [0.33, 0.71, 0], 0.1, "crust"), ...[[0, 0.3], [-0.11, 0.55], [0.13, 0.58]].map(([x, y]) => disc(0.075, 0.03, "sign-red", x, y, 0.035, 12))],
  frites: () => [...Array.from({ length: 9 }, (_, i) => move(turnZ(block(0.055, 0.5, 0.055, "flag-yellow", 0, 0, 0, 0.01), (i % 3 - 1) * -0.12), (i % 3 - 1) * 0.12 + (i % 2) * 0.03, 0.18, (Math.floor(i / 3) - 1) * 0.07)), hull([[-0.16, 0, -0.1], [0.16, 0, -0.1], [0.16, 0, 0.1], [-0.16, 0, 0.1], [-0.24, 0.42, -0.14], [0.24, 0.42, -0.14], [0.24, 0.34, 0.14], [-0.24, 0.34, 0.14]], "flag-red")],
  soupe: () => [...bowlOf("persimmon", "leaf-light"), beam([0.15, 0.28, 0], [0.46, 0.55, 0], 0.035, "steel")],
  miel: () => [lathe([[0.2, 0], [0.26, 0.05], [0.26, 0.36], [0.2, 0.42]], 14, "flame"), rod(0.22, 0.07, "sal-light", 0, 0.42), block(0.28, 0.18, 0.03, "cream", 0, 0.12, 0.25, 0.01), ball(0.05, "flame", 0, 0.21, 0.265)],
  eau: () => glassOf("stream-blue"),
  jus: () => glassOf("carrot"),
};

// Animals: a body along z, looking a little over your shoulder at +z.

interface Beast { readonly coat: Colour; readonly head?: Colour; readonly legs?: number; readonly size?: readonly [w: number, h: number, l: number]; readonly face?: readonly [w: number, h: number, d: number]; readonly snout?: Colour; readonly up?: number }

function beast({ coat, head = coat, legs = 0.2, size: [w, h, l] = [0.3, 0.28, 0.5], face: [fw, fh, fd] = [0.26, 0.24, 0.22], snout, up = 0.1 }: Beast): Part[] {
  const y = legs + up + h * 0.4, z = l / 2 + fd / 3;
  return [
    block(w, h, l, coat, 0, legs, 0, 0.06), ...both((s) => [l / 2 - 0.06, -l / 2 + 0.06].map((at) => block(0.08, legs + 0.05, 0.08, head, s * (w / 2 - 0.05), 0, at, 0.015))),
    block(fw, fh, fd, head, 0, y, z, 0.05), ...eyes(fw * 0.28, y + fh * 0.6, z + fd / 2, 0.028),
    ...(snout ? [block(fw * 0.55, fh * 0.42, 0.08, snout, 0, y + 0.02, z + fd / 2 + 0.02, 0.03), ...both((s) => [ball(0.014, "eye", s * 0.03, y + 0.02 + fh * 0.24, z + fd / 2 + 0.06)])] : [ball(0.025, "nose", 0, y + fh * 0.38, z + fd / 2)]),
  ];
}
const pointed = (x: number, y: number, z: number, colour: Colour): Part[] => both((s) => [move(prism(4, 0.06, 0.13, colour, 0), s * x, y, z)]);
const wing = (colour: Colour, s: number, x: number, y: number, reach: number, h: number): Part => hull([[s * x, y, 0], [s * (x + reach), y + h, 0.02], [s * (x + reach * 0.9), y + h * 0.1, 0.02], [s * (x + reach * 0.4), y - h * 0.5, 0.02], [s * (x + reach * 0.5), y + h * 0.3, -0.02]], colour);

const animals: Record<string, () => Part[]> = {
  chat: () => [...beast({ coat: "cloth-grey", head: "cloth-grey", snout: "white" }), ...pointed(0.08, 0.63, 0.31, "cloth-grey"), beam([0, 0.42, -0.22], [0, 0.62, -0.36], 0.06, "cloth-grey"), beam([0, 0.6, -0.36], [0.05, 0.8, -0.32], 0.055, "white")],
  souris: () => [scale(ball(0.18, "mouse", 0, 0.17), 1, 0.9, 1.4), move(turnX(prism(10, 0.12, 0.2, "mouse", 0.02), TURN), 0, 0.17, 0.2), ball(0.03, "pink", 0, 0.17, 0.4), ...eyes(0.06, 0.24, 0.27, 0.022), ...both((s) => [disc(0.1, 0.03, "ear-pink", s * 0.13, 0.36, 0.1)]), beam([0, 0.1, -0.22], [0.16, 0.05, -0.55], 0.025, "pink")],
  cochon: () => [...beast({ coat: "pink", snout: "ear-pink", size: [0.38, 0.34, 0.56], legs: 0.14 }), ...pointed(0.09, 0.6, 0.34, "ear-pink"), ball(0.04, "ear-pink", 0.02, 0.36, -0.3)],
  mouton: () => [...beast({ coat: "white", head: "crow-grey", size: [0.3, 0.26, 0.46] }), ...[[-0.12, 0.38, 0.14], [0.12, 0.38, 0.14], [-0.14, 0.4, -0.12], [0.14, 0.4, -0.12], [0, 0.46, 0], [0, 0.44, 0.2], [0, 0.4, -0.22], [-0.17, 0.3, 0], [0.17, 0.3, 0]].map(([x, y, z]) => ball(0.13, "white", x, y, z)), ball(0.1, "white", 0, 0.66, 0.28)],
  cheval: () => [...beast({ coat: "bunny-brown", legs: 0.36, up: 0.28, size: [0.28, 0.28, 0.62], face: [0.18, 0.2, 0.36], snout: "goat" }), beam([0, 0.55, 0.22], [0, 0.86, 0.36], 0.17, "bunny-brown"), ...[0, 1, 2, 3].map((i) => block(0.07, 0.13, 0.1, "bark", 0, 0.6 + i * 0.09, 0.14 + i * 0.045, 0.02)), ...pointed(0.05, 0.93, 0.33, "bunny-brown"), beam([0, 0.6, -0.3], [0, 0.26, -0.42], 0.08, "bark")],
  canard: () => [scale(ball(0.2, "flag-yellow", 0, 0.24), 1, 0.85, 1.35), ball(0.14, "flag-yellow", 0, 0.5, 0.16), block(0.12, 0.04, 0.12, "carrot", 0, 0.46, 0.32, 0.015), ...eyes(0.07, 0.54, 0.27, 0.022), ...both((s) => [scale(ball(0.12, "flame", 0, 0.26 / 1, 0), 1, 1, 1.4)].map((p) => move(scale(p, 0.4, 1, 1), s * 0.18, 0, 0))), hull([[-0.06, 0.28, -0.22], [0.06, 0.28, -0.22], [0, 0.42, -0.36], [0, 0.24, -0.24]], "flag-yellow")],
  oiseau: () => [scale(ball(0.18, "mid-blue", 0, 0.34), 1, 1, 1.25), ball(0.13, "mid-blue", 0, 0.55, 0.12), scale(ball(0.13, "cream", 0, 0.32, 0.11), 1, 1, 1), move(turnX(prism(4, 0.04, 0.12, "carrot", 0), TURN), 0, 0.54, 0.23), ...eyes(0.065, 0.59, 0.22, 0.02), ...both((s) => [wing("deep-blue", s, 0.14, 0.38, 0.32, 0.26)]), hull([[-0.07, 0.36, -0.2], [0.07, 0.36, -0.2], [0.1, 0.42, -0.46], [-0.1, 0.42, -0.46], [0, 0.31, -0.2]], "deep-blue"), ...both((s) => [rod(0.015, 0.18, "carrot", s * 0.05, 0, 0)])],
  papillon: () => [...both((s) => [slab([[s * 0.03, 0.4], [s * 0.42, 0.78], [s * 0.5, 0.5], [s * 0.3, 0.36]], 0.03, "lilac"), slab([[s * 0.03, 0.38], [s * 0.34, 0.34], [s * 0.34, 0.1], [s * 0.16, 0.06]], 0.03, "mane-pink"), disc(0.07, 0.05, "flame", s * 0.33, 0.56), beam([0, 0.6, 0.02], [s * 0.1, 0.78, 0.04], 0.018, "eye")]), ball(0.05, "eye", 0, 0.36, 0, 4.5), ball(0.06, "eye", 0, 0.62)],
  abeille: () => [...[[-0.18, "flag-yellow", 0.14], [-0.06, "eye", 0.19], [0.06, "flag-yellow", 0.2], [0.18, "eye", 0.16]].map(([z, c, r]) => move(turnX(prism(14, r as number, 0.12, c as Colour), TURN), 0, 0.3, z as number)), ball(0.14, "flag-yellow", 0, 0.32, 0.36), ...eyes(0.07, 0.37, 0.47), ...both((s) => [move(turnZ(scale(ball(0.17, "ice", 0, 0, 0), 1.3, 0.15, 0.8), s * 0.5), s * 0.22, 0.56, 0), beam([s * 0.04, 0.42, 0.42], [s * 0.1, 0.58, 0.5], 0.018, "eye")]), move(turnX(prism(6, 0.04, 0.12, "eye", 0), -TURN), 0, 0.3, -0.18)],
  escargot: () => [scale(ball(0.13, "goat", 0, 0.08), 1, 0.7, 3), beam([0, 0.08, 0.3], [0, 0.34, 0.4], 0.12, "goat"), ...both((s) => [beam([s * 0.03, 0.34, 0.4], [s * 0.08, 0.5, 0.44], 0.022, "goat"), ball(0.03, "eye", s * 0.08, 0.51, 0.44)]), ...[[0.27, 0.16, "clay"], [0.19, 0.2, "straw"], [0.11, 0.24, "clay"], [0.05, 0.28, "straw"]].map(([r, w, c]) => move(turnZ(prism(16, r as number, w as number, c as Colour), TURN), (w as number) / 2, 0.36, -0.06))],
  tortue: () => [dome(0.32, 0.26, "leaf", 10, 3), ...around(6, 0.19, () => ball(0.07, "leaf-light", 0, 0.15, 0)), ball(0.07, "leaf-light", 0, 0.24, 0), ball(0.11, "rice", 0, 0.16, 0.4), ...eyes(0.05, 0.2, 0.49, 0.02), ...both((s) => [ball(0.08, "rice", s * 0.24, 0.05, 0.2), ball(0.08, "rice", s * 0.24, 0.05, -0.2)])].map((p) => move(p, 0, 0.03, 0)),
  grenouille: () => [scale(ball(0.24, "flag-green", 0, 0.2), 1.15, 0.8, 1), ...both((s) => [ball(0.09, "flag-green", s * 0.14, 0.38, 0.1), ball(0.06, "white", s * 0.14, 0.4, 0.16), ball(0.035, "eye", s * 0.14, 0.4, 0.21), scale(ball(0.13, "leaf", s * 0.26, 0.12, -0.06), 1, 0.9, 1), block(0.12, 0.04, 0.18, "leaf", s * 0.24, 0, 0.18, 0.015)]), block(0.26, 0.018, 0.03, "leaf", 0, 0.18, 0.225, 0)],
  serpent: () => [...Array.from({ length: 9 }, (_, i) => ball(0.09 - i * 0.004, i % 2 ? "flag-green" : "rice", Math.sin(i * 0.9) * 0.16, 0.09, 0.3 - i * 0.12)), beam([0, 0.09, 0.32], [0.02, 0.42, 0.36], 0.12, "flag-green"), ball(0.12, "flag-green", 0.02, 0.48, 0.38), ...eyes(0.06, 0.52, 0.48, 0.022), beam([0.02, 0.45, 0.48], [0.02, 0.43, 0.62], 0.02, "flag-red")],
  araignee: () => [ball(0.2, "eye", 0, 0.3, -0.1), ball(0.13, "crow-grey", 0, 0.27, 0.14), ...both((s) => [ball(0.035, "white", s * 0.05, 0.31, 0.25), ball(0.016, "eye", s * 0.05, 0.31, 0.28), ...[-0.2, -0.05, 0.1, 0.22].flatMap((z) => [beam([s * 0.08, 0.28, z * 0.5], [s * 0.36, 0.48, z * 1.4], 0.03, "eye"), beam([s * 0.36, 0.48, z * 1.4], [s * 0.5, 0, z * 1.9], 0.025, "eye")])])],
  ours: () => [...beast({ coat: "leather", snout: "goat-brown", size: [0.42, 0.38, 0.56], legs: 0.18, face: [0.32, 0.28, 0.24] }), ...both((s) => [ball(0.06, "leather", s * 0.13, 0.72, 0.32)])],
  lion: () => [...beast({ coat: "straw", snout: "goat", size: [0.3, 0.28, 0.56], legs: 0.24, face: [0.24, 0.24, 0.24], up: 0.14 }), ...around(10, 0.17, () => ball(0.09, "robe-brown", 0, 0, 0)).map((p) => move(turnX(p, TURN), 0, 0.61, 0.3)), beam([0, 0.46, -0.27], [0, 0.34, -0.5], 0.04, "straw"), ball(0.07, "robe-brown", 0, 0.33, -0.52)],
  elephant: () => [...beast({ coat: "wolf-grey", size: [0.44, 0.42, 0.6], legs: 0.24, face: [0.3, 0.32, 0.26], up: 0.12 }), ...both((s) => [disc(0.2, 0.04, "crow-grey", s * 0.27, 0.72, 0.3, 12), beam([s * 0.09, 0.56, 0.5], [s * 0.1, 0.46, 0.66], 0.04, "white")]), beam([0, 0.62, 0.48], [0, 0.34, 0.58], 0.1, "wolf-grey"), beam([0, 0.36, 0.57], [0, 0.14, 0.64], 0.08, "wolf-grey"), beam([0, 0.16, 0.63], [0, 0.12, 0.76], 0.07, "wolf-grey")],
  poisson: () => [scale(ball(0.22, "carrot", 0, 0, 0), 1.6, 1, 0.55), slab([[-0.3, 0], [-0.55, 0.2], [-0.55, -0.2]], 0.05, "ember"), slab([[-0.08, 0.18], [0.1, 0.18], [-0.1, 0.34]], 0.04, "ember"), ...both((s) => [ball(0.045, "white", 0.21, 0.06, s * 0.09), ball(0.025, "eye", 0.22, 0.06, s * 0.125)]), move(turnZ(disc(0.21, 0.13, "white", 0, 0, 0, 14), 0), 0.02, 0, 0)].slice(0, 7),
};

// At home.

const cup = (colour: Colour, x = 0): Part[] => [lathe([[0.13, 0], [0.2, 0.04], [0.22, 0.32]], 14, colour), rod(0.19, 0.02, "bark", x, 0.305), beam([0.2, 0.25, 0], [0.32, 0.24, 0], 0.045, colour), beam([0.32, 0.26, 0], [0.31, 0.1, 0], 0.045, colour), beam([0.32, 0.1, 0], [0.18, 0.08, 0], 0.045, colour)];
const cutlery = (top: Part[]): Part[] => [block(0.07, 0.5, 0.035, "steel", 0, 0, 0, 0.012), ...top];
const pane = (w: number, h: number, y: number, z: number, colour: Colour): Part => block(w, h, 0.02, colour, 0, y, z, 0);
const face = (r: number, y: number, z: number): Part[] => [disc(r, 0.03, "white", 0, y, z), beam([0, y, z + 0.03], [0, y + r * 0.72, z + 0.03], 0.03, "eye"), beam([0, y, z + 0.03], [r * 0.5, y + r * 0.1, z + 0.03], 0.03, "eye"), ...around(12, r * 0.86, () => block(0.02, 0.01, 0.045, "eye", 0, 0, 0, 0)).map((p) => move(turnX(p, TURN), 0, y, z + 0.03))];

const home: Record<string, () => Part[]> = {
  chaise: () => [block(0.42, 0.06, 0.42, "sal-light", 0, 0.38, 0), ...both((s) => [block(0.055, 0.38, 0.055, "sal", s * 0.17, 0, 0.17), block(0.055, 0.9, 0.055, "sal", s * 0.17, 0, -0.18)]), ...[0.56, 0.72].map((y) => block(0.34, 0.1, 0.04, "sal-light", 0, y, -0.18, 0.01))],
  porte: () => [block(0.72, 1.2, 0.08, "sal", 0, 0, 0, 0.01), block(0.6, 1.12, 0.1, "cloth-red", 0, 0, 0.01, 0.01), ...[0.12, 0.62].map((y) => block(0.42, 0.38, 0.03, "cloth-rose", 0, y, 0.06, 0.02)), ball(0.045, "gold", 0.23, 0.56, 0.1)],
  fenetre: () => [block(0.9, 0.9, 0.08, "white", 0, 0, 0, 0.02), ...[-0.2, 0.2].flatMap((x) => [0.09, 0.49].map((y) => move(pane(0.34, 0.34, y, 0.045, "stream-blue"), x, 0, 0))), block(1, 0.07, 0.2, "sal-light", 0, -0.05, 0.06, 0.015)],
  lampe: () => [rod(0.17, 0.04, "steel-dark"), rod(0.025, 0.5, "steel-dark", 0, 0.03), move(prism(14, 0.27, 0.28, "flame", 0.15), 0, 0.46, 0), ball(0.07, "cream", 0, 0.46)],
  horloge: () => [disc(0.42, 0.1, "cloth-red", 0, 0.42), ...face(0.35, 0.42, 0.05)],
  montre: () => [block(0.16, 1.1, 0.04, "leather", 0, 0, -0.03, 0.015), disc(0.2, 0.08, "gold", 0, 0.55), ...face(0.16, 0.55, 0.045), block(0.04, 0.05, 0.05, "gold", 0.21, 0.53, 0, 0.01)],
  television: () => [block(1.1, 0.68, 0.08, "eye", 0, 0.14, 0, 0.02), pane(1, 0.58, 0.19, 0.045, "stream-blue"), disc(0.1, 0.02, "flame", 0.3, 0.58, 0.06), hull([[-0.5, 0.19, 0.05], [0.5, 0.19, 0.05], [0.1, 0.4, 0.05], [-0.25, 0.5, 0.05], [-0.25, 0.5, 0.065], [0, 0.19, 0.065]], "flag-green"), block(0.08, 0.14, 0.05, "eye"), block(0.44, 0.03, 0.2, "eye")],
  telephone: () => [block(0.4, 0.8, 0.06, "eye", 0, 0, 0, 0.03), pane(0.34, 0.64, 0.1, 0.03, "mid-blue"), ...[0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => block(0.07, 0.07, 0.02, (["flag-red", "flag-yellow", "flag-green"] as const)[(x + y) % 3], -0.1 + x * 0.1, 0.36 + y * 0.12, 0.045, 0.01))), disc(0.03, 0.02, "steel", 0, 0.05, 0.035)],
  ordinateur: () => [block(0.9, 0.05, 0.6, "steel", 0, 0, 0.3, 0.015), ...[0, 1, 2, 3].map((i) => block(0.76, 0.012, 0.065, "steel-dark", 0, 0.048, 0.1 + i * 0.09, 0)), block(0.2, 0.012, 0.12, "steel-dark", 0, 0.048, 0.5, 0), block(0.9, 0.62, 0.05, "steel", 0, 0.03, -0.02, 0.015), pane(0.82, 0.52, 0.08, 0.01, "deep-blue"), block(0.4, 0.04, 0.02, "white", -0.14, 0.44, 0.02, 0), block(0.56, 0.04, 0.02, "white", -0.06, 0.34, 0.02, 0)],
  crayon: () => [move(prism(6, 0.08, 0.13, "eye", 0), 0, 0, 0), move(prism(6, 0.08, 0.18, "cloth-cream", 0.08), 0, 0, 0)].slice(0, 0).concat([lathe([[0.012, 0], [0.03, 0.06]], 6, "eye"), lathe([[0.03, 0.06], [0.08, 0.2]], 6, "cloth-cream"), rod(0.08, 0.6, "flag-yellow", 0, 0.2), rod(0.083, 0.06, "steel", 0, 0.8), rod(0.08, 0.09, "pink", 0, 0.86)]).map((p) => turnZ(p, -0.5)),
  stylo: () => [lathe([[0.012, 0], [0.05, 0.12]], 10, "steel"), rod(0.055, 0.5, "mid-blue", 0, 0.12), rod(0.06, 0.24, "deep-blue", 0, 0.6), block(0.03, 0.22, 0.03, "steel", 0, 0.62, 0.075, 0.005)].map((p) => turnZ(p, -0.5)),
  ciseaux: () => both((s) => [beam([s * -0.02, 0.4, s * 0.02], [s * 0.2, 1, s * 0.02], 0.07, "steel"), beam([s * -0.02, 0.44, s * 0.02], [s * -0.16, 0.22, s * 0.02], 0.06, "flag-red"), ...hoop(0.11, 0.06, "flag-red", s * -0.18, 0.13, s * 0.02, 10)]),
  livre: () => [hull([[-0.5, 0.1, -0.35], [0, 0, -0.35], [0, 0, 0.35], [-0.5, 0.1, 0.35], [-0.5, 0.13, -0.35], [0, 0.03, -0.35], [0, 0.03, 0.35], [-0.5, 0.13, 0.35]], "cloth-red"), hull([[0.5, 0.1, -0.35], [0, 0, -0.35], [0, 0, 0.35], [0.5, 0.1, 0.35], [0.5, 0.13, -0.35], [0, 0.03, -0.35], [0, 0.03, 0.35], [0.5, 0.13, 0.35]], "cloth-red"), ...both((s) => [hull([[s * 0.46, 0.13, -0.31], [0, 0.03, -0.31], [0, 0.03, 0.31], [s * 0.46, 0.13, 0.31], [s * 0.46, 0.18, -0.31], [0, 0.09, -0.31], [0, 0.09, 0.31], [s * 0.46, 0.18, 0.31]], "white"), ...[0, 1, 2, 3].map((i) => beam([s * 0.08, 0.108, -0.2 + i * 0.13], [s * 0.38, 0.167, -0.2 + i * 0.13], 0.016, "cloth-grey"))])].map((p) => turnX(p, 0.7)),
  sac: () => [block(0.56, 0.6, 0.28, "flag-blue", 0, 0, 0, 0.08), block(0.42, 0.24, 0.08, "mid-blue", 0, 0.06, 0.16, 0.03), hull([[-0.27, 0.62, -0.13], [0.27, 0.62, -0.13], [0.27, 0.62, 0.15], [-0.27, 0.62, 0.15], [0.24, 0.4, 0.17], [-0.24, 0.4, 0.17]], "deep-blue"), block(0.06, 0.08, 0.03, "gold", 0, 0.38, 0.17, 0.01), beam([-0.09, 0.6, -0.05], [-0.07, 0.74, -0.05], 0.035, "deep-blue"), beam([0.09, 0.6, -0.05], [0.07, 0.74, -0.05], 0.035, "deep-blue"), beam([-0.09, 0.73, -0.05], [0.09, 0.73, -0.05], 0.035, "deep-blue")],
  boite: () => [block(0.6, 0.42, 0.6, "straw-dark", 0, 0, 0, 0.01), block(0.5, 0.02, 0.5, "bark", 0, 0.41, 0, 0), ...both((s) => [move(turnZ(block(0.24, 0.02, 0.6, "straw", s * 0.12, 0, 0, 0), s * 0.7), s * 0.3, 0.42, 0)]), move(turnX(block(0.6, 0.02, 0.22, "straw", 0, 0, 0.11, 0), 0.6), 0, 0.42, 0.3)],
  cadeau: () => [block(0.6, 0.46, 0.6, "flag-red", 0, 0, 0, 0.02), block(0.66, 0.12, 0.66, "sign-red", 0, 0.42, 0, 0.02), block(0.1, 0.56, 0.68, "gold", 0, 0, 0, 0.005), block(0.68, 0.56, 0.1, "gold", 0, 0, 0, 0.005), ...both((s) => [move(turnZ(scale(ball(0.11, "gold"), 1.5, 0.8, 0.6), s * 0.5), s * 0.15, 0.62, 0)]), ball(0.06, "gold", 0, 0.58)],
  verre: () => [lathe([[0.15, 0], [0.16, 0.03], [0.2, 0.46], [0.2, 0.48], [0.18, 0.48], [0.14, 0.06]], 14, "ice"), rod(0.17, 0.02, "stream-blue", 0, 0.05)],
  tasse: () => cup("cloth-sky"),
  assiette: () => [rod(0.3, 0.05, "white", 0, 0, 0, 0.42), rod(0.31, 0.012, "pale-blue", 0, 0.045), rod(0.27, 0.012, "white", 0, 0.05)].map((p) => turnX(p, 0.8)),
  fourchette: () => cutlery([block(0.22, 0.08, 0.035, "steel", 0, 0.48, 0, 0.012), ...[-0.085, -0.028, 0.028, 0.085].map((x) => block(0.03, 0.24, 0.03, "steel", x, 0.54, 0, 0.006))]),
  couteau: () => [block(0.09, 0.36, 0.06, "sal", 0, 0, 0, 0.02), slab([[-0.045, 0.36], [0.06, 0.36], [0.06, 0.74], [-0.045, 0.86]], 0.025, "steel")],
  cuillere: () => cutlery([move(scale(ball(0.14, "steel"), 0.85, 1.25, 0.35), 0, 0.62, 0), move(scale(ball(0.1, "steel-dark"), 0.85, 1.25, 0.2), 0, 0.62, 0.04)]),
  bouteille: () => [lathe([[0.15, 0], [0.17, 0.03], [0.17, 0.5], [0.07, 0.68], [0.06, 0.86]], 14, "shop-green"), rod(0.065, 0.06, "gold", 0, 0.85), block(0.2, 0.22, 0.3, "cream", 0, 0.16, 0.04, 0.04)],
  parapluie: () => [lathe([[0.5, 0.62], [0.42, 0.76], [0.24, 0.88], [0, 0.94]], 8, "flag-red"), rod(0.018, 1, "steel-dark"), beam([0, 0.02, 0], [0.1, 0, 0], 0.045, "sal"), beam([0.1, 0, 0], [0.13, 0.09, 0], 0.045, "sal")],
  savon: () => [move(scale(ball(0.24, "mane-pink", 0, 0.1), 1.4, 0.45, 0.9), 0, 0.05, 0), ...[[-0.2, 0.32, 0.08, 0.08], [0.02, 0.38, 0, 0.11], [0.24, 0.3, 0.06, 0.07], [0.16, 0.5, 0, 0.05]].map(([x, y, z, r]) => ball(r, "wisp-pale", x, y, z))],
  brosse: () => [block(0.07, 0.8, 0.05, "flag-green", 0, 0, 0, 0.02), ...[0, 1, 2, 3].map((i) => block(0.07, 0.05, 0.12, i % 2 ? "white" : "pale-blue", 0, 0.57 + i * 0.055, 0.07, 0.008))].map((p) => turnZ(p, -0.35)),
  miroir: () => [scale(disc(0.34, 0.07, "gold", 0, 0.52, 0, 22), 0.85, 1.1, 1), scale(disc(0.28, 0.02, "wisp-pale", 0, 0.52, 0.045, 22), 0.85, 1.1, 1), block(0.4, 0.06, 0.2, "gold", 0, 0.12, 0), beam([-0.12, 0.42, 0.06], [0.06, 0.72, 0.06], 0.03, "white")],
  bougie: () => [rod(0.2, 0.04, "monastery-gold"), rod(0.09, 0.44, "cloth-cream", 0, 0.03), rod(0.01, 0.06, "eye", 0, 0.47), ball(0.06, "flame", 0, 0.6, 0, 1.7), ball(0.03, "ember", 0, 0.56, 0.04, 1.5)],
  valise: () => [block(0.8, 0.54, 0.26, "clay", 0, 0.03, 0, 0.05), ...[-0.24, 0.24].map((x) => block(0.07, 0.55, 0.28, "leather", x, 0.03, 0, 0.01)), beam([-0.12, 0.57, 0], [-0.1, 0.68, 0], 0.045, "leather"), beam([0.12, 0.57, 0], [0.1, 0.68, 0], 0.045, "leather"), beam([-0.12, 0.68, 0], [0.12, 0.68, 0], 0.045, "leather")],
  marteau: () => [block(0.07, 0.7, 0.07, "sal-light", 0, 0, 0, 0.02), move(turnZ(prism(8, 0.09, 0.4, "steel-dark"), TURN), 0.2, 0.7, 0), move(turnZ(prism(8, 0.11, 0.06, "steel"), TURN), 0.26, 0.7, 0)],
  echelle: () => [...both((s) => [block(0.06, 1.3, 0.06, "sal", s * 0.2, 0, 0, 0.01)]), ...[0.15, 0.4, 0.65, 0.9, 1.15].map((y) => block(0.4, 0.05, 0.05, "sal-light", 0, y, 0, 0.01))].map((p) => turnX(p, -0.15)),
  balai: () => [rod(0.03, 0.9, "sal-light", 0, 0.34), hull([[-0.07, 0.36, -0.04], [0.07, 0.36, -0.04], [0.07, 0.36, 0.04], [-0.07, 0.36, 0.04], [-0.24, 0, -0.08], [0.24, 0, -0.08], [0.24, 0, 0.08], [-0.24, 0, 0.08]], "straw"), block(0.2, 0.05, 0.11, "flag-red", 0, 0.28, 0, 0.01)],
  seau: () => [lathe([[0.2, 0], [0.3, 0.42], [0.32, 0.44]], 16, "flag-blue"), rod(0.27, 0.02, "stream-blue", 0, 0.41), ...Array.from({ length: 8 }, (_, i) => { const at = (k: number): Vec3 => [Math.cos((k / 8) * Math.PI) * 0.31, 0.42 + Math.sin((k / 8) * Math.PI) * 0.3, 0]; return beam(at(i), at(i + 1), 0.025, "steel"); })],
  photo: () => [block(0.9, 0.7, 0.05, "sal-light", 0, 0, 0, 0.015), pane(0.76, 0.56, 0.07, 0.03, "pale-blue"), slab([[-0.38, 0.07], [0.38, 0.07], [0.1, 0.42], [-0.08, 0.3]], 0.015, "grass", 0.045), disc(0.07, 0.02, "flame", -0.22, 0.5, 0.05)],
  piece: () => [disc(0.36, 0.08, "gold", 0, 0.36, 0, 24), disc(0.29, 0.1, "flame", 0, 0.36, 0, 24), ...star(0.18, 0.12, "gold", 0.36)],
};

/** A five-pointed star facing you, its middle at +y+. */
function star(r: number, d: number, colour: Colour, y: number, x = 0): Part[] {
  const at = (i: number, k: number): readonly [number, number] => [x + Math.sin((i * Math.PI) / 5) * k, y + Math.cos((i * Math.PI) / 5) * k];
  return [slab([1, 3, 5, 7, 9].map((i) => at(i, r * 0.45)), d, colour), ...[0, 2, 4, 6, 8].map((i) => slab([at(i, r), at(i + 1, r * 0.45), at(i - 1, r * 0.45)], d, colour))];
}

const heart = (colour: Colour): Part[] => [...both((s) => [disc(0.21, 0.16, colour, s * 0.17, 0.5, 0, 18)]), slab([[-0.35, 0.4], [0, 0.62], [0.35, 0.4], [0, 0]], 0.18, colour)];

// Clothes.

const clothes: Record<string, () => Part[]> = {
  chapeau: () => [lathe([[0.46, 0], [0.48, 0.02], [0.46, 0.045]], 20, "straw"), lathe([[0.27, 0.03], [0.26, 0.24], [0.18, 0.32], [0, 0.34]], 16, "straw"), rod(0.275, 0.08, "flag-red", 0, 0.045)],
  chaussure: () => [block(0.24, 0.06, 0.62, "white", 0, 0, 0, 0.02), block(0.22, 0.14, 0.58, "flag-red", 0, 0.05, 0, 0.05), block(0.21, 0.18, 0.28, "flag-red", 0, 0.16, -0.14, 0.05), ...[0.02, 0.1].map((z) => block(0.18, 0.02, 0.03, "white", 0, 0.2 - z * 0.2, z + 0.02, 0.005)), block(0.17, 0.02, 0.2, "eye", 0, 0.33, -0.14, 0)],
  chaussette: () => [block(0.2, 0.5, 0.2, "flag-green", 0, 0.1, -0.1, 0.05), block(0.2, 0.18, 0.44, "flag-green", 0, 0, 0.02, 0.07), block(0.22, 0.09, 0.22, "white", 0, 0.56, -0.1, 0.02), ...[0.28, 0.42].map((y) => block(0.205, 0.05, 0.205, "flame", 0, y, -0.1, 0.01))],
  pantalon: () => [block(0.5, 0.26, 0.24, "indigo", 0, 0.62, 0, 0.03), ...both((s) => [move(turnZ(block(0.22, 0.66, 0.22, "indigo", 0, 0, 0, 0.03), s * 0.06), s * 0.17, 0, 0)]), block(0.52, 0.07, 0.26, "leather", 0, 0.82, 0, 0.01), block(0.08, 0.08, 0.28, "gold", 0, 0.815, 0, 0.01)],
  robe: () => [lathe([[0.4, 0], [0.34, 0.2], [0.17, 0.52], [0.2, 0.72], [0.17, 0.84]], 14, "mane-pink"), rod(0.185, 0.06, "lilac-dark", 0, 0.5), ...both((s) => [move(turnZ(block(0.13, 0.2, 0.14, "mane-pink", 0, 0, 0, 0.03), s * 0.7), s * 0.25, 0.64, 0)]), ...around(9, 0.32, () => ball(0.035, "white", 0, 0.12, 0.03))],
  chemise: () => [block(0.5, 0.62, 0.22, "cloth-sky", 0, 0, 0, 0.04), ...both((s) => [move(turnZ(block(0.18, 0.34, 0.2, "cloth-sky", 0, 0, 0, 0.03), s * 0.6), s * 0.38, 0.3, 0), move(turnZ(block(0.14, 0.05, 0.04, "white", 0, 0, 0, 0.01), s * 0.6), s * 0.06, 0.55, 0.11)]), ...[0.08, 0.2, 0.32, 0.44].map((y) => ball(0.02, "white", 0, y, 0.115))],
  manteau: () => [block(0.54, 0.86, 0.28, "cloth-mustard", 0, 0, 0, 0.05), block(0.03, 0.8, 0.02, "bark", 0, 0.02, 0.14, 0), ...both((s) => [move(turnZ(block(0.18, 0.56, 0.2, "cloth-mustard", 0, 0, 0, 0.04), s * 0.25), s * 0.4, 0.24, 0), block(0.16, 0.05, 0.03, "straw-dark", s * 0.15, 0.24, 0.14, 0.01)]), block(0.36, 0.1, 0.32, "bark", 0, 0.82, 0, 0.03), ...[0.34, 0.5, 0.66].map((y) => ball(0.028, "bark", 0.06, y, 0.145))],
  gant: () => [block(0.32, 0.36, 0.14, "cloth-red", 0, 0.16, 0, 0.05), block(0.28, 0.16, 0.15, "white", 0, 0.02, 0, 0.02), ...[-0.115, -0.038, 0.038, 0.115].map((x, i) => block(0.07, [0.2, 0.26, 0.24, 0.17][i], 0.1, "cloth-red", x, 0.48, 0, 0.025)), move(turnZ(block(0.08, 0.22, 0.1, "cloth-red", 0, 0, 0, 0.025), -0.7), 0.15, 0.24, 0)],
  echarpe: () => [...around(12, 0.2, () => ball(0.085, "flag-red", 0, 0.62, 0)), ...both((s) => [move(turnZ(block(0.14, 0.5, 0.07, "flag-red", 0, 0, 0, 0.02), s * 0.12), s * 0.08, 0.1, 0.22), ...[0.2, 0.36].map((y) => move(turnZ(block(0.145, 0.05, 0.075, "white", 0, 0, 0, 0), s * 0.12), s * (0.1 - (y - 0.1) * 0.12), y, 0.22))])],
  lunettes: () => both((s) => [...hoop(0.17, 0.05, "eye", s * 0.22, 0.2), disc(0.15, 0.015, "ice", s * 0.22, 0.2, 0), beam([s * 0.05, 0.22, 0], [0, 0.24, 0], 0.035, "eye"), beam([s * 0.38, 0.22, 0], [s * 0.38, 0.22, -0.5], 0.035, "eye")]),
  bague: () => [...hoop(0.22, 0.09, "gold", 0, 0.26, 0, 18), move(prism(6, 0.05, 0.08, "ice", 0.11), 0, 0.5, 0), move(prism(6, 0.11, 0.05, "wisp-pale", 0.07), 0, 0.58, 0)],
};

// Out of doors.

const cloudOf = (colour: Colour, y: number): Part[] => [[-0.24, 0, 0.17], [0, 0.07, 0.24], [0.26, 0, 0.18], [0.02, -0.05, 0.2]].map(([x, up, r]) => ball(r, colour, x, y + up));
const tree = (x: number, z: number, s: number): Part[] => [rod(0.05 * s, 0.2 * s, "bark", x, 0, z), ...[0.16, 0.36, 0.54].map((y, i) => move(prism(8, (0.26 - i * 0.06) * s, 0.3 * s, i % 2 ? "leaf-light" : "leaf", 0), x, y * s, z))];
const roofed = (w: number, h: number, d: number, wall: Colour, roof: Colour): Part[] => [block(w, h, d, wall, 0, 0, 0, 0.01), hull([[-w / 2 - 0.05, h, -d / 2 - 0.05], [w / 2 + 0.05, h, -d / 2 - 0.05], [w / 2 + 0.05, h, d / 2 + 0.05], [-w / 2 - 0.05, h, d / 2 + 0.05], [0, h + 0.36, -d / 2 - 0.05], [0, h + 0.36, d / 2 + 0.05]], roof)];

const outdoors: Record<string, () => Part[]> = {
  soleil: () => [disc(0.3, 0.14, "flame", 0, 0.55), ...around(10, 0.42, (i) => turnX(prism(3, 0.07, i % 2 ? 0.13 : 0.18, "gold", 0), TURN)).map((p) => move(turnX(p, TURN), 0, 0.55, 0)), ...eyes(0.1, 0.6, 0.08, 0.035), beam([-0.09, 0.46, 0.08], [0.09, 0.46, 0.08], 0.03, "ember")],
  lune: () => Array.from({ length: 9 }, (_, i) => { const a = 0.5 + i * 0.27, at = (t: number): Vec3 => [-Math.sin(t) * 0.4, 0.45 + Math.cos(t) * 0.4, 0]; return beam(at(a), at(a + 0.29), 0.05 + Math.sin(((i + 0.5) / 9) * Math.PI) * 0.15, "horn-gold"); }),
  nuage: () => cloudOf("white", 0.3),
  pluie: () => [...cloudOf("cloth-grey", 0.75), ...[[-0.26, 0.3], [-0.1, 0.16], [0.06, 0.34], [0.22, 0.18], [0.34, 0.34], [-0.02, 0]].map(([x, y]) => lathe([[0, 0], [0.04, 0.05], [0, 0.17]], 8, "stream-blue")).map((p, i) => move(p, [-0.26, -0.1, 0.06, 0.22, 0.34, 0.02][i], [0.3, 0.16, 0.34, 0.18, 0.34, 0][i], 0))],
  neige: () => [0, 1, 2].flatMap((i) => [beam([0, -0.42, 0], [0, 0.42, 0], 0.05, "ice"), ...both((s) => both((v) => [beam([0, v * 0.22, 0], [s * 0.12, v * 0.34, 0], 0.035, "ice")]))].map((p) => turnZ(p, (i * Math.PI) / 3))),
  feuille: () => [slab([[0, 0.1], [-0.2, 0.32], [-0.18, 0.52], [0, 0.82], [0.18, 0.52], [0.2, 0.32]], 0.03, "leaf-light"), beam([0, -0.08, 0.02], [0, 0.74, 0.02], 0.028, "leaf"), ...[0.28, 0.42, 0.56].flatMap((y) => both((s) => [beam([0, y, 0.02], [s * 0.13, y + 0.09, 0.02], 0.018, "leaf")]))].map((p) => turnZ(p, -0.35)),
  fleur: () => [rod(0.025, 0.56, "leaf"), ...around(8, 0.14, () => scale(ball(0.09, "mane-pink"), 0.8, 0.35, 1.3)).map((p) => move(turnX(p, 0.9), 0, 0.64, 0)), move(turnX(dome(0.09, 0.06, "flame"), 0.9), 0, 0.65, 0.02), leaf(0, 0.2), scale(leaf(0, 0.28), -1, 1, 1)],
  arbre: () => [rod(0.09, 0.44, "bark"), ball(0.3, "leaf-light", 0, 0.66), ball(0.2, "leaf", -0.2, 0.54, 0.08), ball(0.2, "leaf", 0.2, 0.58, 0.04), ball(0.18, "leaf-light", 0.05, 0.86)],
  foret: () => [tree(-0.36, 0.1, 1), tree(0, -0.16, 1.4), tree(0.38, 0.06, 1.1), tree(0.05, 0.3, 0.8), tree(-0.3, -0.32, 1.1)].flat(),
  montagne: () => [prism(7, 0.6, 0.86, "crag", 0), move(prism(7, 0.215, 0.31, "snow", 0), 0, 0.57, 0), move(prism(6, 0.36, 0.5, "crag-dark", 0), 0.44, 0, 0.16), move(prism(6, 0.13, 0.18, "snow", 0), 0.44, 0.335, 0.16)],
  mer: () => [block(1.1, 0.16, 0.8, "water", 0, 0, 0, 0.02), ...[-0.26, 0, 0.26].flatMap((z, k) => [-0.36, 0, 0.36].map((x) => move(prism(3, 0.16, 0.1, "stream-blue", 0.03), x + (k % 2) * 0.14 - 0.06, 0.14, z)))],
  ile: () => [rod(0.62, 0.06, "stream-blue"), dome(0.36, 0.16, "flame"), ...[0, 1, 2, 3].map((i) => rod(0.045, 0.16, "sal-light", 0.05 + i * i * 0.012, 0.12 + i * 0.14)), ...around(6, 0.12, () => move(turnX(block(0.1, 0.02, 0.34, "leaf-light", 0, 0, 0.1, 0.005), 0.45), 0, 0, 0)).map((p) => move(p, 0.16, 0.72, 0)), ball(0.05, "bark", 0.13, 0.66, 0.08)],
  nid: () => [lathe([[0.16, 0], [0.34, 0.12], [0.36, 0.22], [0.27, 0.22], [0.2, 0.12]], 12, "straw-dark"), ...around(3, 0.1, () => ball(0.095, "pale-blue", 0, 0.24, 0, 1.25))],
  maison: () => [...roofed(0.8, 0.52, 0.6, "house-honey", "cloth-red"), block(0.18, 0.34, 0.04, "sal", 0, 0, 0.3, 0.01), ...both((s) => [block(0.17, 0.17, 0.03, "stream-blue", s * 0.26, 0.2, 0.3, 0.005)]), block(0.12, 0.3, 0.12, "brick", 0.24, 0.62, 0, 0.01)],
  ecole: () => [...roofed(0.5, 0.62, 0.46, "brick", "slate"), ...both((s) => [block(0.5, 0.4, 0.4, "clay", s * 0.48, 0, 0, 0.01), block(0.56, 0.06, 0.46, "slate", s * 0.48, 0.4, 0, 0.01), ...[-0.12, 0.12].map((x) => block(0.14, 0.18, 0.03, "window-warm", s * 0.48 + x, 0.14, 0.2, 0.005))]), block(0.2, 0.3, 0.03, "sal", 0, 0, 0.23, 0.01), disc(0.09, 0.03, "white", 0, 0.5, 0.24), rod(0.012, 0.3, "steel", 0, 0.9), block(0.2, 0.12, 0.01, "flag-blue", 0.1, 1.08, 0, 0)],
  chateau: () => [block(0.7, 0.5, 0.5, "stone-light", 0, 0, 0, 0.01), ...both((s) => [-0.25, 0.25].flatMap((z) => [rod(0.14, 0.76, "stone-light", s * 0.38, 0, z), move(prism(12, 0.18, 0.3, "flag-blue", 0), s * 0.38, 0.76, z)])), ...[-0.2, 0, 0.2].map((x) => block(0.1, 0.09, 0.09, "stone-light", x, 0.49, 0.21, 0)), block(0.2, 0.3, 0.04, "sal", 0, 0, 0.25, 0.02), rod(0.012, 0.2, "steel", 0.38, 1.02, 0.25), block(0.14, 0.09, 0.01, "flag-red", 0.45, 1.12, 0.25, 0)],
  pont: () => [...Array.from({ length: 8 }, (_, i) => { const at = (k: number): Vec3 => [-0.6 + k * 0.15, 0.1 + Math.sin((k / 8) * Math.PI) * 0.26, 0]; return hull([at(i), at(i + 1)].flatMap(([x, y]) => [[x, y, -0.2], [x, y, 0.2], [x, y + 0.08, -0.2], [x, y + 0.08, 0.2]] as Vec3[]), "stone-light"); }), ...both((s) => [block(0.2, 0.16, 0.44, "stone", s * 0.56, 0, 0, 0.02), ...Array.from({ length: 8 }, (_, i) => block(0.04, 0.16, 0.04, "stone", -0.52 + i * 0.15, 0.17 + Math.sin(((i + 0.5) / 8) * Math.PI) * 0.26, s * 0.18, 0))]), block(1.2, 0.03, 0.34, "stream-blue", 0, 0, 0, 0)],
  tente: () => [hull([[-0.5, 0, -0.45], [0.5, 0, -0.45], [0.5, 0, 0.45], [-0.5, 0, 0.45], [0, 0.72, -0.45], [0, 0.72, 0.45]], "flag-green"), hull([[-0.16, 0, 0.46], [0.16, 0, 0.46], [0, 0.56, 0.46], [0, 0, 0.44]], "eye"), beam([0, 0.7, 0.45], [0, 0.82, 0.45], 0.03, "sal")],
};

// Things that go, and toys.

const wheels = (xs: readonly number[], z: number, r = 0.11): Part[] => xs.flatMap((x) => both((s) => [disc(r, 0.08, "tyre", x, r, s * z, 14), disc(r * 0.5, 0.1, "steel", x, r, s * z, 10)]));
const windows = (xs: readonly number[], y: number, z: number, colour: Colour = "ice"): Part[] => xs.map((x) => block(0.15, 0.16, z * 2 + 0.02, colour, x, y, 0, 0.01));

const going: Record<string, () => Part[]> = {
  voiture: () => [block(1, 0.26, 0.46, "flag-red", 0, 0.1, 0, 0.06), hull([[-0.34, 0.34, -0.2], [0.26, 0.34, -0.2], [0.26, 0.34, 0.2], [-0.34, 0.34, 0.2], [-0.24, 0.58, -0.18], [0.12, 0.58, -0.18], [0.12, 0.58, 0.18], [-0.24, 0.58, 0.18]], "flag-red"), ...windows([-0.14, 0.05], 0.37, 0.195), ...wheels([-0.3, 0.3], 0.22), ...both((s) => [ball(0.05, "flame", 0.49, 0.24, s * 0.15)])],
  bus: () => [block(1.3, 0.56, 0.46, "flag-yellow", 0, 0.12, 0, 0.05), ...windows([-0.48, -0.28, -0.08, 0.12, 0.32], 0.38, 0.23), block(0.03, 0.26, 0.38, "ice", 0.645, 0.34, 0, 0.005), ...wheels([-0.38, 0.4], 0.22, 0.12), ...both((s) => [ball(0.04, "white", 0.65, 0.22, s * 0.15)])],
  camion: () => [block(0.8, 0.56, 0.48, "white", -0.22, 0.16, 0, 0.02), block(0.36, 0.46, 0.46, "flag-blue", 0.42, 0.12, 0, 0.05), block(0.04, 0.2, 0.36, "ice", 0.59, 0.34, 0, 0.01), ...wheels([-0.42, -0.14, 0.42], 0.22, 0.12)],
  train: () => [move(turnZ(prism(14, 0.2, 0.6, "flag-blue"), -TURN), 0, 0.38, 0), block(0.3, 0.56, 0.44, "flag-red", -0.12, 0.16, 0, 0.03), block(0.38, 0.05, 0.52, "eye", -0.12, 0.72, 0, 0.01), block(0.9, 0.08, 0.4, "eye", 0.12, 0.14, 0, 0.01), rod(0.06, 0.2, "eye", 0.44, 0.54, 0, 0.09), ...windows([-0.12], 0.5, 0.22), ...wheels([-0.14, 0.16, 0.42], 0.21), ball(0.06, "flame", 0.6, 0.4), ball(0.09, "white", 0.4, 0.86), ball(0.12, "white", 0.24, 1.02)],
  avion: () => [move(turnZ(lathe([[0.02, -0.6], [0.1, -0.5], [0.13, -0.1], [0.13, 0.4], [0.04, 0.6]], 12, "white"), -TURN), 0, 0, 0), hull([[-0.1, -0.02, -0.75], [0.04, -0.02, -0.75], [0.24, -0.02, 0], [-0.12, -0.02, 0], [-0.12, 0.02, 0], [0.24, 0.02, 0]], "mid-blue"), hull([[-0.1, -0.02, 0.75], [0.04, -0.02, 0.75], [0.24, -0.02, 0], [-0.12, -0.02, 0], [-0.12, 0.02, 0], [0.24, 0.02, 0]], "mid-blue"), slab([[-0.52, 0.06], [-0.34, 0.06], [-0.5, 0.36], [-0.62, 0.36]], 0.03, "flag-red"), hull([[-0.6, 0.04, -0.24], [-0.48, 0.04, -0.24], [-0.38, 0.04, 0], [-0.48, 0.04, 0.24], [-0.6, 0.04, 0.24], [-0.5, 0.07, 0]], "mid-blue"), ...[-0.16, -0.02, 0.12, 0.26].map((x) => ball(0.028, "stream-blue", x, 0.05, 0.115)), block(0.1, 0.06, 0.16, "stream-blue", 0.44, 0.05, 0, 0.02)],
  bateau: () => [hull([[-0.36, 0, -0.14], [0.3, 0, -0.14], [0.3, 0, 0.14], [-0.36, 0, 0.14], [-0.5, 0.22, -0.22], [0.36, 0.22, -0.22], [0.62, 0.24, 0], [0.36, 0.22, 0.22], [-0.5, 0.22, 0.22]], "sal-light"), rod(0.025, 0.95, "sal", 0, 0.2), slab([[0.04, 0.34], [0.48, 0.34], [0.04, 1.08]], 0.02, "white"), slab([[-0.04, 0.34], [-0.36, 0.34], [-0.04, 0.94]], 0.02, "flag-red")],
  fusee: () => [lathe([[0.12, 0.1], [0.2, 0.26], [0.2, 0.66], [0.1, 0.94], [0, 1.06]], 14, "white"), lathe([[0.135, 0.86], [0.06, 1.0], [0, 1.08]], 14, "flag-red"), ...around(3, 0.18, () => slab([[0, 0], [0.16, -0.04], [0.02, 0.36], [-0.02, 0.36]], 0.03, "flag-red")).map((p) => move(p, 0, 0.1, 0)), disc(0.09, 0.06, "stream-blue", 0, 0.6, 0.18), ball(0.1, "flame", 0, 0.04, 0, 1.5), ball(0.05, "ember", 0, 0, 0.05, 1.4)],
  roue: () => [...hoop(0.34, 0.14, "tyre", 0, 0.42, 0, 18), disc(0.08, 0.12, "steel", 0, 0.42), ...[0, 1, 2, 3].map((i) => move(turnZ(block(0.64, 0.03, 0.03, "steel", 0, -0.015, 0, 0), (i * Math.PI) / 4), 0, 0.42, 0))],
  balle: () => [ball(0.3, "flag-red", 0, 0.3), rod(0.306, 0.07, "white", 0, 0.265)],
  ballon: () => [ball(0.28, "mid-blue", 0, 0.92, 0, 1.2), move(prism(6, 0.05, 0.07, "mid-blue", 0.01), 0, 0.55, 0), beam([0, 0.56, 0], [0.05, 0.28, 0], 0.014, "eye"), beam([0.05, 0.28, 0], [0, 0, 0], 0.014, "eye")],
  poupee: () => [lathe([[0.24, 0.12], [0.1, 0.42], [0.09, 0.46]], 12, "mane-pink"), ball(0.16, "skin-5", 0, 0.6), ball(0.17, "hair-brown", 0, 0.65, -0.035), ...both((s) => [ball(0.07, "hair-brown", s * 0.18, 0.62), beam([s * 0.07, 0.42, 0], [s * 0.24, 0.3, 0.04], 0.05, "skin-5"), rod(0.03, 0.14, "skin-5", s * 0.07, 0)]), ...eyes(0.055, 0.6, 0.15, 0.022)],
  robot: () => [block(0.4, 0.38, 0.28, "steel", 0, 0.2, 0, 0.03), block(0.34, 0.26, 0.26, "steel", 0, 0.64, 0, 0.03), rod(0.04, 0.08, "steel-dark", 0, 0.57), ...both((s) => [disc(0.055, 0.04, "wisp-blue", s * 0.08, 0.8, 0.13), block(0.1, 0.22, 0.14, "steel-dark", s * 0.1, 0, 0, 0.02), block(0.09, 0.32, 0.1, "steel-dark", s * 0.26, 0.24, 0, 0.02)]), block(0.16, 0.03, 0.02, "eye", 0, 0.7, 0.13, 0), rod(0.012, 0.12, "steel-dark", 0, 0.9), ball(0.035, "flag-red", 0, 1.03), ...[["flag-red", -0.08], ["flag-yellow", 0], ["flag-green", 0.08]].map(([c, x]) => ball(0.028, c as Colour, x as number, 0.44, 0.14))],
  "cerf-volant": () => [slab([[0, 0.4], [0, 1.1], [-0.02, 0.84]], 0.02, "flag-red"), slab([[0, 0.4], [-0.3, 0.84], [0, 1.1]], 0.02, "flag-yellow"), slab([[0, 0.4], [0.3, 0.84], [0, 1.1]], 0.02, "flag-blue"), beam([0, 0.4, 0], [0.12, 0.2, 0], 0.014, "eye"), beam([0.12, 0.2, 0], [0, 0, 0], 0.014, "eye"), ...[[0.09, 0.24], [0.06, 0.1]].flatMap(([x, y]) => both((s) => [slab([[x, y], [x + s * 0.08, y + 0.04], [x + s * 0.08, y - 0.04]], 0.02, "flag-red")]))],
  de: () => [block(0.5, 0.5, 0.5, "white", 0, 0, 0, 0.05), ...[[0, 0], [-0.13, 0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, -0.13]].map(([x, y]) => disc(0.045, 0.02, "eye", x, 0.25 + y, 0.25, 10)), ...[[-0.12, 0.12], [0, 0], [0.12, -0.12]].map(([x, z]) => rod(0.045, 0.012, "eye", x, 0.495, z)), ...[[-0.1, 0.1], [0.1, -0.1]].map(([y, z]) => move(turnZ(prism(10, 0.045, 0.012, "eye"), -TURN), 0.245, 0.25 + y, z))],
  guitare: () => [disc(0.26, 0.12, "sal-light", 0, 0.26), disc(0.2, 0.12, "sal-light", 0, 0.56), disc(0.085, 0.02, "eye", 0, 0.46, 0.065), block(0.08, 0.6, 0.05, "bark", 0, 0.62, 0.05, 0.005), block(0.13, 0.16, 0.05, "sal", 0, 1.2, 0.04, 0.01), block(0.18, 0.03, 0.03, "bark", 0, 0.2, 0.065, 0), ...[-0.02, 0, 0.02].map((x) => block(0.006, 1.04, 0.008, "steel", x, 0.2, 0.085, 0))].map((p) => turnZ(p, -0.25)),
  trompette: () => [move(turnZ(lathe([[0.03, 0], [0.035, 0.6], [0.07, 0.75], [0.2, 0.9]], 12, "gold"), -TURN), -0.4, 0.24, 0), ...both((s) => [beam([-0.2, 0.24, 0], [-0.2, 0.12, 0], 0.03, "gold")]), beam([-0.2, 0.12, 0], [0.2, 0.12, 0], 0.035, "gold"), beam([0.2, 0.12, 0], [0.2, 0.24, 0], 0.03, "gold"), ...[-0.08, 0, 0.08].map((x) => rod(0.025, 0.2, "steel", x, 0.18))],
  tambour: () => [rod(0.32, 0.34, "flag-red"), rod(0.335, 0.05, "gold"), rod(0.335, 0.05, "gold", 0, 0.3), rod(0.31, 0.02, "cream", 0, 0.34), beam([-0.24, 0.4, 0.2], [0.2, 0.42, 0], 0.03, "sal"), beam([0.26, 0.4, 0.2], [-0.12, 0.42, 0.04], 0.03, "sal")],
  piano: () => [block(1, 0.86, 0.3, "eye", 0, 0, -0.1, 0.02), block(1, 0.08, 0.26, "eye", 0, 0.42, 0.16, 0.01), block(0.92, 0.03, 0.18, "white", 0, 0.5, 0.17, 0), ...[-0.36, -0.26, -0.1, 0, 0.1, 0.26, 0.36].map((x) => block(0.04, 0.025, 0.1, "eye", x, 0.525, 0.13, 0)), ...both((s) => [block(0.06, 0.42, 0.06, "eye", s * 0.44, 0, 0.24, 0)])],
};

// The body: big, simple, friendly.

const SKIN: Colour = "skin-1";
const finger = (x: number, y: number, h: number, a: number): Part => move(turnZ(block(0.09, h, 0.1, SKIN, 0, 0, 0, 0.035), a), x, y, 0);
const headOf = (): Part[] => [ball(0.3, SKIN, 0, 0.36, 0, 1.1), move(scale(ball(0.31, "hair-brown"), 1, 0.7, 1), 0, 0.52, -0.05), ...both((s) => [ball(0.07, SKIN, s * 0.3, 0.36)])];

const body: Record<string, () => Part[]> = {
  tete: () => [...headOf(), ...both((s) => [ball(0.045, "white", s * 0.11, 0.42, 0.26), ball(0.026, "eye", s * 0.11, 0.42, 0.295)]), ball(0.045, "skin-2", 0, 0.33, 0.3), beam([-0.08, 0.2, 0.26], [0.08, 0.2, 0.26], 0.03, "cloth-rose")],
  main: () => [block(0.4, 0.4, 0.12, SKIN, 0, 0.14, 0, 0.05), block(0.24, 0.18, 0.11, SKIN, 0, 0, 0, 0.03), finger(-0.15, 0.48, 0.24, 0.12), finger(-0.05, 0.5, 0.3, 0.04), finger(0.05, 0.5, 0.29, -0.04), finger(0.15, 0.48, 0.22, -0.12), finger(0.17, 0.2, 0.28, -0.8)],
  pied: () => [block(0.22, 0.4, 0.2, SKIN, 0, 0.1, -0.16, 0.06), block(0.26, 0.16, 0.52, SKIN, 0, 0, 0.02, 0.06), ...[-0.1, -0.035, 0.025, 0.075, 0.115].map((x, i) => ball(0.055 - i * 0.006, SKIN, x, 0.06, 0.29 - i * 0.012))],
  oeil: () => [ball(0.32, "white", 0, 0.32), disc(0.16, 0.06, "mid-blue", 0, 0.32, 0.29), disc(0.08, 0.08, "eye", 0, 0.32, 0.3), ball(0.03, "white", 0.05, 0.38, 0.345)],
  nez: () => [hull([[0, 0.72, 0], [-0.07, 0.7, -0.04], [0.07, 0.7, -0.04], [-0.2, 0.16, -0.04], [0.2, 0.16, -0.04], [0, 0.2, 0.26], [-0.08, 0.12, 0.16], [0.08, 0.12, 0.16]], SKIN), ...both((s) => [ball(0.09, SKIN, s * 0.15, 0.17, 0.03), ball(0.04, "skin-4", s * 0.07, 0.11, 0.14)])],
  bouche: () => [slab(Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.42, 0.42 - Math.sin((i / 8) * Math.PI) * 0.36] as const), 0.08, "cloth-maroon"), block(0.6, 0.09, 0.05, "white", 0, 0.33, 0.035, 0.015), scale(disc(0.17, 0.05, "pink", 0, 0.14, 0.04), 1.2, 1, 1),
    ...Array.from({ length: 10 }, (_, i) => { const at = (k: number): Vec3 => [Math.cos((k / 10) * Math.PI) * 0.44, 0.42 - Math.sin((k / 10) * Math.PI) * 0.38, 0.02]; return beam(at(i), at(i + 1), 0.1, "cloth-rose"); }), beam([-0.44, 0.42, 0.02], [0, 0.47, 0.02], 0.09, "cloth-rose"), beam([0, 0.47, 0.02], [0.44, 0.42, 0.02], 0.09, "cloth-rose")],
  oreille: () => [scale(disc(0.3, 0.12, SKIN, 0, 0.45, 0, 18), 0.75, 1.15, 1), scale(disc(0.2, 0.05, "skin-2", 0.03, 0.47, 0.06, 18), 0.75, 1.2, 1), scale(disc(0.1, 0.05, SKIN, 0.03, 0.42, 0.09, 14), 0.8, 1.2, 1), ball(0.1, SKIN, -0.05, 0.14)],
  dent: () => [block(0.44, 0.36, 0.3, "white", 0, 0.3, 0, 0.1), ...both((s) => [hull([[s * 0.03, 0.36, -0.12], [s * 0.21, 0.36, -0.12], [s * 0.21, 0.36, 0.12], [s * 0.03, 0.36, 0.12], [s * 0.12, 0, -0.03], [s * 0.16, 0, 0.03]], "white"), ball(0.1, "white", s * 0.12, 0.64)])],
  coeur: () => heart("flag-red"),
  bras: () => [move(turnZ(block(0.17, 0.46, 0.17, SKIN, 0, 0, 0, 0.05), 0.9), 0.28, 0.1, 0), block(0.18, 0.14, 0.18, "cloth-sky", 0.3, 0.06, 0, 0.03), move(turnZ(block(0.15, 0.44, 0.15, SKIN, 0, 0, 0, 0.05), -0.1), -0.1, 0.34, 0), ball(0.12, SKIN, -0.05, 0.86), ball(0.1, SKIN, 0.06, 0.32)],
  jambe: () => [block(0.18, 0.5, 0.18, SKIN, 0, 0.42, 0, 0.05), block(0.24, 0.2, 0.24, "indigo", 0, 0.84, 0, 0.03), ball(0.1, SKIN, 0, 0.44, 0.02), block(0.15, 0.4, 0.15, SKIN, 0, 0.06, 0, 0.04), block(0.18, 0.12, 0.34, "flag-red", 0, 0, 0.07, 0.04)],
};

// Colours, as pots of paint; numbers, as that many stars.

const pot = (colour: Colour) => (): Part[] => [rod(0.26, 0.42, "steel"), rod(0.27, 0.12, colour, 0, 0.32), block(0.1, 0.24, 0.04, colour, 0.1, 0.12, 0.255, 0.02), scale(ball(0.25, colour, 0, 0.44 / 0.3, 0), 1, 0.3, 1), beam([-0.05, 0.5, 0], [0.24, 0.86, 0], 0.045, "sal-light")];
const count = (n: number) => (): Part[] => Array.from({ length: n }, (_, i) => {
  const columns = Math.ceil(Math.sqrt(n)), row = Math.floor(i / columns), inRow = Math.min(columns, n - row * columns);
  return star(0.24, 0.1, "gold", 0.24 + (Math.ceil(n / columns) - 1 - row) * 0.5, (i % columns - (inRow - 1) / 2) * 0.52);
}).flat();

const COLOURED: Readonly<Record<string, Colour>> = { rouge: "flag-red", bleu: "flag-blue", vert: "flag-green", jaune: "flag-yellow", rose: "mane-pink", violet: "lilac-dark", noir: "eye", blanc: "white", gris: "cloth-grey", marron: "leather" };
const NUMBERS = ["deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];

/** Every picture made for a word, by its file's name (the word without accents), standing on y = 0. */
export const PICTURES: Readonly<Record<string, () => Part[]>> = Object.fromEntries(Object.entries({
  ...food, ...animals, ...home, ...clothes, ...outdoors, ...going, ...body,
  ...Object.fromEntries(Object.entries(COLOURED).map(([word, colour]) => [word, pot(colour)])),
  ...Object.fromEntries(NUMBERS.map((word, i) => [word, count(i + 2)])),
}).map(([key, make]) => [key, () => standing(make())]));
