// The merveilles (pure): little round creatures from the world's folktales
// (app/frontend/pali/core/merveilles.json). One chubby body with a face,
// and a choice of ears, horns, wings, tails and backs. Each faces +z, feet
// on y = 0, and stands, hops and shows off with the clips Follower and
// Studio play (idle, walk, emote-yes).
import type { Animal } from "./animals.ts";
import { cycle, hopClips, shift, turn, type Clip, type Euler } from "./clips.ts";
import { around, beam, block, hull, lathe, move, prism, scale, turnX, turnY, turnZ, type Part, type Vec3 } from "./geometry.ts";
import type { RigNode } from "./glb.ts";
import type { Colour } from "./palette.ts";

type Side = 1 | -1;
type Paint = Colour | readonly Colour[];

interface Look {
  readonly coat: Colour;
  readonly belly?: Colour;
  /** How tall it is for its width: 1 is a ball. */
  readonly tall?: number;
  readonly size?: number;
  readonly ears?: "cat" | "round" | "long" | "pointy" | "flop";
  readonly inside?: Colour;
  readonly horns?: "one" | "two" | "curl" | "antlers" | "bull" | "nose";
  readonly horn?: Colour;
  readonly wings?: "bat" | "feather";
  readonly wing?: Colour;
  readonly tail?: "bushy" | "cat" | "two" | "dragon" | "puff" | "fish" | "tuft" | "plumes" | "flame" | "curl";
  readonly tailed?: Paint;
  readonly nose?: "button" | "snout" | "beak" | "trunk" | "muzzle";
  readonly nosed?: Colour;
  readonly feet?: Colour | null;
  readonly arms?: "stubs" | "flippers" | "tentacles";
  readonly armed?: Colour;
  readonly back?: "spikes" | "shell" | "mane" | "ruff";
  readonly backed?: Paint;
  readonly marks?: "spots" | "stripes" | "mask" | "patches";
  readonly marked?: Paint;
  readonly eyes?: "two" | "one" | "shut" | "sad";
  readonly cheeks?: Colour | null;
  /** Two more little heads, one on each side. */
  readonly heads?: boolean;
  /** Anything of its own, on its head: from its crown up, in the space of a ball of radius 0.2. */
  readonly crown?: () => Part[];
  /** It floats, with no feet. */
  readonly floats?: boolean;
}

const R = 0.2; // the body's radius
const colours = (p: Paint): readonly Colour[] => (typeof p === "string" ? [p] : p);
const both = (make: (s: Side) => Part[]): Part[] => [...make(1), ...make(-1)];
const ball = (r: number, colour: Colour, x = 0, y = 0, z = 0, tall = 1, n = 12, steps = 7): Part =>
  move(lathe(Array.from({ length: steps + 1 }, (_, i) => [Math.sin((i / steps) * Math.PI) * r, -Math.cos((i / steps) * Math.PI) * r * tall] as const), n, colour), x, y, z);
const bead = (r: number, colour: Colour, x: number, y: number, z: number): Part => ball(r, colour, x, y, z, 1, 7, 4);
const cone = (r: number, h: number, colour: Colour, n = 7, top = 0.004): Part => prism(n, r, h, colour, top);
/** How far out the body's skin is, up its side at (x, y) from its middle. */
const skin = (x: number, y: number, tall: number): number => Math.sqrt(Math.max(0, R * R - x * x - (y / tall) ** 2));

function eyesOf(look: Look, tall: number, spread = 0.078, up = 0.045): Part[] {
  const kind = look.eyes ?? "two";
  const eye = (x: number, r: number): Part[] => {
    const z = skin(x, up, tall);
    return [bead(r, "eye", x, up, z - r * 0.35), bead(r * 0.36, "white", x + r * 0.28, up + r * 0.4, z + r * 0.52)];
  };
  if (kind === "one") {
    const z = skin(0, up, tall);
    const disc = (r: number, colour: Colour, out: number): Part => move(turnX(prism(16, r, 0.03, colour, r * 0.8), Math.PI / 2), 0, up, z + out);
    return [disc(0.078, "white", -0.02), disc(0.05, "mid-blue", -0.004), disc(0.03, "eye", 0.004), bead(0.012, "white", 0.016, up + 0.018, z + 0.034)];
  }
  if (kind === "shut") return both((s) => [move(turnZ(block(0.065, 0.013, 0.02, "eye", 0, 0, 0, 0.004), s * 0.25), s * spread, up, skin(spread, up, tall) - 0.004)]);
  const sad = kind === "sad" ? both((s) => [bead(0.017, "ice", s * (spread + 0.012), up - 0.055, skin(spread, up - 0.05, tall)), move(turnZ(block(0.06, 0.012, 0.014, "eye", 0, 0, 0, 0.003), s * -0.4), s * spread, up + 0.05, skin(spread, up + 0.05, tall))]) : [];
  return [...both((s) => eye(s * spread, 0.034)), ...sad];
}

function noseOf({ nose = "button", nosed, coat, belly }: Look, tall: number): Part[] {
  const y = -0.015, z = Math.max(skin(0, y, tall), belly ? 0.219 : 0);
  switch (nose) {
    case "button": return [bead(0.017, nosed ?? "nose", 0, y + 0.005, z), ...both((s) => [beam([0, y - 0.036, z + 0.001], [s * 0.03, y - 0.022, z - 0.003], 0.009, "nose")])];
    case "snout": return [scale(bead(0.062, nosed ?? coat, 0, (y - 0.01) / 0.75, z), 1, 0.75, 1), ...both((s) => [bead(0.01, "nose", s * 0.022, y + 0.005, z + 0.056)])];
    case "muzzle": return [scale(bead(0.068, nosed ?? "white", 0, (y - 0.02) / 0.8, z - 0.01), 1, 0.8, 1), bead(0.02, "nose", 0, y + 0.012, z + 0.05)];
    case "beak": return [hull([[-0.045, y + 0.012, z - 0.03], [0.045, y + 0.012, z - 0.03], [0, y + 0.04, z - 0.02], [0, y - 0.008, z + 0.085]], nosed ?? "carrot"), hull([[-0.034, y + 0.005, z - 0.03], [0.034, y + 0.005, z - 0.03], [0, y - 0.035, z - 0.02], [0, y - 0.018, z + 0.05]], nosed ?? "carrot")];
    case "trunk": return ([[0, z, 0.042], [-0.045, z + 0.045, 0.036], [-0.09, z + 0.06, 0.031], [-0.125, z + 0.09, 0.028]] as const).map(([dy, dz, r]) => bead(r, nosed ?? coat, 0, y + dy, dz));
  }
}

function earsOf({ ears, horns, coat, inside = "ear-pink" }: Look, top: number): Part[] {
  if (!ears) return [];
  const y = top - 0.055;
  return both((s) => {
    const place = (parts: Part[], lean: number, x = 0.1, z = 0) => parts.map((p) => move(turnZ(p, -s * lean), s * x, y, z));
    switch (ears) {
      case "cat": return place([cone(0.062, 0.12, coat, 4), move(cone(0.036, 0.08, inside, 4), 0, 0.008, 0.024)], 0.3, 0.115);
      case "round": return place([move(turnX(prism(10, 0.062, 0.035, coat), Math.PI / 2), 0, 0.04, 0), move(turnX(prism(10, 0.04, 0.01, inside), Math.PI / 2), 0, 0.04, 0.032)], 0.3, 0.135);
      case "long": return place([block(0.068, 0.24, 0.04, coat, 0, 0, 0, 0.018), block(0.036, 0.18, 0.012, inside, 0, 0.03, 0.02, 0.005)], horns === "antlers" ? 0.75 : 0.2, horns === "antlers" ? 0.13 : 0.075);
      case "pointy": return place([hull([[0, -0.03, 0.02], [0, 0.05, 0.02], [0, 0.01, -0.02], [s * 0.11, 0.05, 0]], coat)], 0, 0.15, 0).map((p) => move(p, 0, -0.06, 0));
      case "flop": return place([block(0.07, 0.17, 0.04, coat, 0, 0, 0, 0.018)], 2.55, 0.12).map((p) => move(p, 0, 0.02, 0.01));
    }
  });
}

function hornsOf({ horns, horn = "horn" }: Look, top: number): Part[] {
  const y = top - 0.03;
  switch (horns) {
    case undefined: return [];
    case "one": return [move(turnX(cone(0.032, 0.16, horn), 0.3), 0, y, 0.06)];
    case "two": return both((s) => [move(turnZ(cone(0.026, 0.09, horn), s * -0.25), s * 0.06, y, 0.02)]);
    case "nose": return [move(turnX(cone(0.036, 0.15, horn), 0.75), 0, 0.01, R * 0.95)];
    case "bull": return both((s) => [beam([s * 0.12, y - 0.03, 0], [s * 0.2, y, 0], 0.045, horn), beam([s * 0.2, y - 0.01, 0], [s * 0.215, y + 0.085, 0], 0.03, horn)]);
    case "curl": return both((s) => Array.from({ length: 10 }, (_, i) => {
      const a = i * 0.55 - 0.6, r = 0.07 - i * 0.004;
      return bead(0.034 - i * 0.0024, horn, s * (0.105 + i * 0.008), y - 0.005 + Math.cos(a) * r, -0.03 - Math.sin(a) * r);
    }));
    case "antlers": return both((s) => [beam([s * 0.05, y - 0.01, 0], [s * 0.1, y + 0.12, 0], 0.022, horn), beam([s * 0.078, y + 0.06, 0], [s * 0.15, y + 0.09, 0.01], 0.018, horn), beam([s * 0.1, y + 0.11, 0], [s * 0.075, y + 0.17, 0], 0.016, horn), beam([s * 0.1, y + 0.11, 0], [s * 0.15, y + 0.16, 0], 0.016, horn)]);
  }
}

function backOf({ back, backed = "horn" }: Look, tall: number): Part[] {
  const paint = colours(backed);
  switch (back) {
    case undefined: return [];
    case "spikes": return [0.25, 0.8, 1.35, 1.9].map((a, i) => move(turnX(cone(0.036, 0.075, paint[i % paint.length], 4), -a), 0, Math.cos(a) * R * tall * 0.96, -Math.sin(a) * R * 0.96));
    case "shell": return [move(turnX(scale(ball(0.17, paint[0], 0, 0, 0, 0.8), 1.05, 1, 1), -1.2), 0, 0.02, -0.085), ...around(5, 0.09, (i) => bead(0.032, paint[(i + 1) % paint.length], 0, 0.115, 0)).map((p) => move(turnX(p, -1.2), 0, 0.02, -0.085))];
    case "mane": return [0, 0.5, 1, 1.5, 2].map((a, i) => bead(0.062, paint[i % paint.length], 0, Math.cos(a) * R * tall * 0.97, -Math.sin(a) * R * 0.97));
    case "ruff": return Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2;
      return bead(0.052, paint[i % paint.length], Math.sin(a) * 0.195, 0.015 + Math.cos(a) * 0.19 * tall, 0.02);
    });
  }
}

function marksOf({ marks, marked = "white" }: Look, tall: number): Part[] {
  const paint = colours(marked);
  const at = (across: number, up: number, r: number, i: number): Part => { // a flat round mark on the skin
    const y = Math.sin(up) * R * tall, ring = Math.cos(up) * R;
    return move(turnY(turnX(prism(9, r, 0.012, paint[i % paint.length]), Math.PI / 2 - up), across), Math.sin(across) * ring * 0.985, y * 0.985, Math.cos(across) * ring * 0.985);
  };
  switch (marks) {
    case undefined: return [];
    case "spots": return ([[1.3, 0.5, 0.03], [-1.2, 0.65, 0.034], [2.3, 0.3, 0.036], [-2.2, 0.1, 0.032], [3.1, 0.7, 0.034], [1.7, -0.15, 0.026], [-1.6, -0.1, 0.028]] as const).map(([a, u, r], i) => at(a, u, r, i));
    case "patches": return ([[1.25, 0.4, 0.055], [-2.0, 0.55, 0.06], [2.6, 0.1, 0.055], [-1.2, -0.2, 0.045], [0.2, 1.05, 0.05]] as const).map(([a, u, r], i) => at(a, u, r, i));
    case "stripes": return [0.35, 0.75, 1.15].flatMap((u, i) => both((s) => [move(turnZ(turnY(block(0.09, 0.022, 0.014, paint[i % paint.length], 0, 0, 0, 0.005), s * 1.45), 0), s * Math.cos(u) * R * 0.98, Math.sin(u) * R * tall * 0.95, -0.01)]));
    case "mask": return both((s) => [move(turnZ(scale(bead(0.055, paint[0], 0, 0, 0), 1.15, 0.85, 0.5), s * -0.35), s * 0.08, 0.04, skin(0.08, 0.04, tall) - 0.012)]);
  }
}

function tailOf({ tail, tailed, coat }: Look): Part[] {
  if (!tail) return [];
  const paint = colours(tailed ?? coat), last = paint[paint.length - 1];
  const chain = (points: readonly Vec3[], sizes: readonly number[]): Part[] => points.map(([x, y, z], i) => bead(sizes[i], paint[Math.min(paint.length - 1, Math.floor((i / points.length) * paint.length))], x, y, z));
  const stick = (s: number): Part[] => chain([[s * 0.01, 0, -0.03], [s * 0.03, 0.03, -0.075], [s * 0.055, 0.075, -0.1], [s * 0.075, 0.125, -0.105], [s * 0.085, 0.17, -0.09]], [0.028, 0.027, 0.026, 0.026, 0.028]);
  switch (tail) {
    case "puff": return [bead(0.058, paint[0], 0, 0, -0.03)];
    case "cat": return stick(1);
    case "two": return both((s) => stick(s * 1.6));
    case "bushy": return chain([[0, 0, -0.03], [0, 0.035, -0.085], [0, 0.09, -0.12], [0, 0.155, -0.12], [0, 0.205, -0.09]], [0.034, 0.055, 0.066, 0.058, 0.034]);
    case "curl": return Array.from({ length: 7 }, (_, i) => bead(0.036 - i * 0.002, paint[i % paint.length], 0, 0.06 - Math.cos(i * 0.8) * 0.06, -0.05 - Math.sin(i * 0.8) * 0.055));
    case "dragon": return [...chain([[0, -0.02, -0.02], [0, -0.035, -0.075], [0, -0.03, -0.125], [0, -0.005, -0.165]], [0.056, 0.045, 0.034, 0.025]), move(turnX(cone(0.036, 0.06, last, 4), -0.9), 0, 0.005, -0.175)];
    case "tuft": return [beam([0, 0, 0], [0, 0.03, -0.11], 0.024, paint[0]), beam([0, 0.03, -0.11], [0, 0.11, -0.14], 0.022, paint[0]), bead(0.036, last, 0, 0.125, -0.14)];
    case "fish": return [...chain([[0, -0.02, -0.03], [0, -0.03, -0.09]], [0.055, 0.04]), ...both((s) => [hull([[0, -0.03, -0.1], [s * 0.02, -0.02, -0.11], [s * 0.1, 0.01, -0.2], [s * 0.03, -0.01, -0.19]], last)])];
    case "plumes": return [-0.55, 0, 0.55].map((a, i) => move(turnZ(turnX(hull([[0, 0, 0], [-0.03, 0.12, 0.004], [0.03, 0.12, 0.004], [0, 0.12, -0.012], [0, 0.22, 0]], paint[i % paint.length]), -0.75), a), 0, 0, -0.02));
    case "flame": return [move(turnX(cone(0.05, 0.16, paint[0]), -0.9), 0, 0, -0.02), move(turnX(cone(0.03, 0.12, last), -0.7), 0, 0.02, -0.03)];
  }
}

function wingOf({ wings, wing = "feather" }: Look, s: Side): Part[] {
  if (wings === "bat") return [beam([0, 0, 0], [s * 0.13, 0.09, -0.02], 0.018, wing), hull([[0, 0, 0], [s * 0.13, 0.095, -0.02], [s * 0.17, 0.0, -0.03], [s * 0.1, -0.02, -0.025], [0, 0, -0.012]], wing), hull([[0, -0.005, 0], [s * 0.1, -0.02, -0.02], [s * 0.08, -0.065, -0.02], [0, -0.04, -0.012]], wing)];
  return [0, 1, 2].map((i) => move(turnZ(scale(ball(0.05, wing, 0, 0, 0, 1.6 - i * 0.2, 8, 5), 0.75, 1, 0.35), -s * (0.75 + i * 0.5)), s * (0.055 + i * 0.012), 0.055 - i * 0.045, -0.01 * i));
}

function armOf({ arms, armed, coat }: Look, s: Side): Part[] {
  const paint = armed ?? coat;
  if (arms === "flippers") return [move(turnZ(scale(ball(0.05, paint, 0, -0.045, 0, 1.4, 8, 5), 0.5, 1, 0.9), s * 0.7), 0, 0, 0)];
  return [scale(ball(0.034, paint, 0, -0.03, 0.01, 1.3, 8, 5), 1, 1, 1)];
}

/** A merveille, built from what makes it itself. */
export function merveille(look: Look): Animal {
  const { coat, belly, tall = 1, size = 1, feet = coat, floats = false, cheeks = "ear-pink" } = look;
  const legs = floats || look.arms === "tentacles" || feet === null ? [] : [1, -1];
  const low = R * tall - 0.015, high = low + (legs.length > 0 ? 0.035 : floats ? 0.12 : 0.04);
  const face = (): Part[] => [...eyesOf(look, tall), ...noseOf(look, tall), ...(cheeks ? both((s) => [scale(bead(0.026, cheeks, (s * 0.128) / 1, 0, skin(0.128, 0, tall) - 0.012), 1, 1, 1)]) : [])];
  const body = [
    ball(R, coat, 0, 0, 0, tall, 14, 9),
    ...(belly ? [scale(ball(0.125, belly, 0, -0.062 * tall, 0.098, tall, 14, 8), 1.08, 1, 1)] : []),
    ...backOf(look, tall), ...marksOf(look, tall), ...face(),
  ];
  const little = (s: Side): Part[] => {
    const own: Look = { ...look, marks: undefined };
    return [ball(R, coat), ...eyesOf(own, 1), ...noseOf(own, 1), ...earsOf(own, R), ...(cheeks ? both((k) => [bead(0.026, cheeks, k * 0.128, 0, skin(0.128, 0, 1) - 0.012)]) : [])]
      .map((p) => move(turnY(scale(p, 0.5, 0.5, 0.5), s * 0.45), s * 0.185, 0.12, 0.05));
  };
  const tentacles = look.arms === "tentacles" ? around(8, 0.13, (i) => scale(ball(0.045, i % 2 ? look.armed ?? coat : coat, 0, -R * tall * 0.86, 0.02, 0.8, 8, 5), 1, 1, 1.6)) : [];
  const node = (name: string, at: Vec3, parts: readonly Part[]): RigNode[] => (parts.length ? [{ name, at, parts }] : []);
  const sides = [1, -1] as const, sideOf = (s: Side) => (s > 0 ? "left" : "right");
  const rig: RigNode = { name: "merveille", parts: [], children: [{
    name: "body", at: [0, high, 0], parts: [...body, ...tentacles, ...(look.heads ? both(little) : [])], children: [
      { name: "head", at: [0, 0, 0], parts: [...earsOf(look, R * tall), ...hornsOf(look, R * tall), ...(look.crown?.() ?? [])] },
      ...legs.map((s) => ({ name: s > 0 ? "leg-left" : "leg-right", at: [s * 0.085, -low + 0.03, 0] as const, parts: [scale(ball(0.05, feet ?? coat, 0, -0.018 / 0.75, 0.025, 1, 8, 5), 1, 0.75, 1.35)] })),
      ...(look.arms && look.arms !== "tentacles" ? sides.flatMap((s) => node(`arm-${sideOf(s)}`, [s * (R - 0.012), 0.0, 0.03], armOf(look, s))) : []),
      ...(look.wings ? sides.flatMap((s) => node(`wing-${sideOf(s)}`, [s * 0.13, 0.07, -0.13], wingOf(look, s))) : []),
      ...node("tail", [0, -0.05 * tall, -R * 0.93], tailOf(look)),
    ],
  }] };
  return grown({ rig, clips: clipsOf(look, high, legs.length > 0) }, size * 1.15);
}

function clipsOf(look: Look, bodyY: number, legs: boolean): Clip[] {
  const [idle, walk] = hopClips({ body: "body", head: "head", legs: legs ? ["leg-left", "leg-right"] : [], arms: look.arms && look.arms !== "tentacles" ? ["arm-left", "arm-right"] : [], bodyY, pace: 0.42, hop: look.floats ? 0.03 : 0.1 });
  const wag = (pace: number, wide: number) => (look.tail ? [turn("tail", cycle(pace, 8, (p) => [0, Math.sin(p * Math.PI * 2) * wide, 0] as Euler))] : []);
  const flap = (pace: number, wide: number) => (look.wings ? [1, -1].map((s) => turn(s > 0 ? "wing-left" : "wing-right", cycle(pace, 8, (p) => [0, 0, s * Math.sin(p * Math.PI * 2) * wide] as Euler))) : []);
  const lift = look.floats ? [shift("body", cycle(3.2, 12, (p) => [0, bodyY + Math.sin(p * Math.PI * 2) * 0.03, 0] as [number, number, number]))] : null;
  const still = lift ? idle.tracks.filter((t) => t.node !== "body") : idle.tracks;
  return [
    { ...idle, tracks: [...still, ...(lift ?? []), ...wag(1.6, 0.35), ...flap(0.8, 0.25)] },
    { ...walk, tracks: [...walk.tracks, ...wag(0.42, 0.5), ...flap(0.42, 0.6)] },
    { name: "emote-yes", tracks: [ // two happy hops, and a turn
      shift("body", cycle(1.2, 16, (p) => [0, bodyY + Math.abs(Math.sin(p * Math.PI * 2)) * 0.12, 0] as [number, number, number])),
      turn("body", cycle(1.2, 12, (p) => [0, p * Math.PI * 2, 0] as Euler)),
      ...flap(0.4, 0.7),
    ] },
  ];
}

/** Bigger or smaller, the clips' heights with it. */
function grown({ rig, clips }: Animal, s: number): Animal {
  const grow = (n: RigNode): RigNode => ({ ...n, ...(n.at ? { at: [n.at[0] * s, n.at[1] * s, n.at[2] * s] as Vec3 } : {}), parts: n.parts.map((p) => scale(p, s, s, s)), children: n.children?.map(grow) });
  return { rig: grow(rig), clips: clips.map((c) => ({ ...c, tracks: c.tracks.map((t) => (t.path === "translation" ? { ...t, values: t.values.map((v) => v * s) } : t)) })) };
}

// What some of them wear on their heads (the body's crown is at y = 0.2).

const crest = (...paint: Colour[]) => (): Part[] => [-0.35, 0, 0.35].map((a, i) => move(turnZ(hull([[0, 0, 0.012], [-0.022, 0.06, 0], [0.022, 0.06, 0], [0, 0.05, -0.012], [0, 0.12, 0]], paint[i % paint.length]), -a), 0, 0.17, 0.02));
const flames = (): Part[] => [move(cone(0.075, 0.2, "fire"), 0, 0.13, 0), move(cone(0.045, 0.14, "flame"), 0.05, 0.13, 0.03), move(cone(0.045, 0.13, "flame"), -0.05, 0.13, 0.01)];
const jewel = (colour: Colour) => (): Part[] => [move(turnX(prism(6, 0.036, 0.02, colour, 0.02), 1.0), 0, 0.128, 0.135), move(turnX(prism(6, 0.044, 0.008, "horn-gold"), 1.0), 0, 0.125, 0.131)];
const water = (): Part[] => [move(prism(12, 0.1, 0.03, "white", 0.115), 0, 0.175, 0), move(prism(12, 0.095, 0.012, "stream-blue"), 0, 0.198, 0), ...around(9, 0.115, () => turnX(hull([[-0.03, 0, 0], [0.03, 0, 0], [0, 0.012, 0], [0, 0, 0.09]], "leaf"), 0.7)).map((p) => move(p, 0, 0.18, 0))];
const goldCrown = (): Part[] => [move(prism(10, 0.075, 0.035, "gold"), 0, 0.175, 0), ...around(5, 0.066, () => cone(0.018, 0.05, "gold", 4)).map((p) => move(p, 0, 0.205, 0)), ...around(5, 0.075, () => bead(0.01, "ruby", 0, 0, 0)).map((p) => move(p, 0, 0.193, 0))];
const cap = (colour: Colour, trim: Colour) => (): Part[] => [move(prism(12, 0.15, 0.035, trim), 0, 0.12, 0), move(prism(10, 0.135, 0.13, colour, 0.05), 0, 0.15, 0), move(turnZ(cone(0.05, 0.12, colour, 8, 0.012), -0.9), 0.0, 0.265, 0), bead(0.026, trim, 0.1, 0.34, 0)];
const flowers = (): Part[] => ([["blossom", -0.08, 0.05], ["flame", 0.02, 0.08], ["white", 0.1, 0.02], ["lilac", -0.02, -0.03]] as const).flatMap(([c, x, z]) => [...around(5, 0.02, () => bead(0.015, c, 0, 0, 0)).map((p) => move(p, x, 0.21, z)), bead(0.012, "gold", x, 0.218, z)]);
const tuft = (paint: Colour) => (): Part[] => [-0.5, 0, 0.5].map((a) => move(turnZ(cone(0.03, 0.1, paint, 5), -a), Math.sin(a) * 0.04, 0.175, 0));
const canopy = (): Part[] => [move(prism(12, 0.25, 0.2, "vermilion", 0.015), 0, 0.02, 0), ...around(6, 0.17, () => block(0.018, 0.012, 0.1, "white", 0, 0.085, 0, 0.003)), move(prism(8, 0.018, 0.07, "wood-slat"), 0, 0.21, 0)];
const bobble = (): Part[] => [move(prism(12, 0.135, 0.05, "white"), 0, 0.125, 0), ball(0.12, "flag-red", 0, 0.165, 0, 0.8), bead(0.036, "white", 0, 0.272, 0)];

/** The merveilles, by their keys in merveilles.json. */
export const LOOKS: Readonly<Record<string, Look>> = {
  dragonnet: { coat: "dragon-green", belly: "dragon-belly", horns: "two", horn: "horn-gold", wings: "bat", wing: "dragon-wing", tail: "dragon", tailed: ["dragon-green", "dragon-wing"], back: "spikes", backed: "dragon-wing", nose: "snout", arms: "stubs" },
  licornette: { coat: "unicorn-white", ears: "cat", inside: "blossom", horns: "one", horn: "horn-gold", back: "mane", backed: ["mane-pink", "lilac", "mane-blue"], tail: "bushy", tailed: ["mane-pink", "lilac"], nose: "snout", nosed: "blossom", feet: "horn-gold" },
  phenixou: { coat: "fire", belly: "flame", nose: "beak", nosed: "gold", wings: "feather", wing: "flame", tail: "plumes", tailed: ["flag-red", "flame", "ember"], crown: crest("flag-red", "flame", "ember"), feet: "gold" },
  griffonnet: { coat: "bunny-gold", belly: "cream", nose: "beak", nosed: "carrot", ears: "cat", inside: "cream", wings: "feather", wing: "bark", tail: "tuft", tailed: ["bunny-gold", "bark"], back: "ruff", backed: ["white", "cream"], feet: "carrot" },
  krakinou: { coat: "lilac-dark", belly: "lilac", arms: "tentacles", armed: "lilac", marks: "spots", marked: "blossom", tall: 1.12, nose: "button" },
  dahuchon: { coat: "bunny-brown", belly: "cream", ears: "flop", horns: "curl", horn: "horn", tail: "puff", tailed: "cream", nose: "muzzle", nosed: "cream", feet: "bark" },
  garouchon: { coat: "wolf-grey", belly: "snow-shade", ears: "cat", tail: "bushy", tailed: ["wolf-grey", "snow-shade"], nose: "muzzle", nosed: "snow-shade", arms: "stubs", crown: tuft("wolf-grey") },
  tanukinou: { coat: "bunny-brown", belly: "cream", ears: "round", inside: "bark", marks: "mask", marked: "bark", tail: "bushy", tailed: ["bunny-brown", "bark", "bunny-brown"], nose: "muzzle", nosed: "cream", feet: "bark", tall: 1.05, crown: () => [move(turnY(hull([[0, 0, 0.07], [0, 0, -0.07], [0.05, 0.015, 0], [-0.05, 0.015, 0], [0, 0.02, 0]], "leaf-light"), 0.5), 0, 0.2, 0.02)] },
  kappinou: { coat: "rice", belly: "cream", nose: "beak", nosed: "flame", back: "shell", backed: ["shop-green", "leaf-light"], crown: water, arms: "stubs", feet: "flame", cheeks: "blossom" },
  bakounou: { coat: "dusk-blue", belly: "white", ears: "round", nose: "trunk", marks: "patches", marked: ["indigo", "lilac"], tail: "tuft", tailed: ["dusk-blue", "indigo"], feet: "indigo", eyes: "shut" },
  nekomatou: { coat: "white", ears: "cat", marks: "patches", marked: ["carrot", "hair"], tail: "two", tailed: ["carrot", "hair"], nosed: "pink", feet: "white" },
  tsuchinou: { coat: "bamboo", belly: "cream", tall: 0.72, size: 1.1, feet: null, tail: "dragon", tailed: ["bamboo", "bamboo-leaf"], marks: "spots", marked: "bark", nosed: "bamboo-leaf" },
  karakassou: { coat: "vermilion", eyes: "one", nose: "button", nosed: "vermilion", feet: null, tall: 0.95, crown: canopy, tail: undefined, arms: "stubs", armed: "wall-cream", belly: undefined, cheeks: null },
  jackalopin: { coat: "bunny-gold", belly: "white", ears: "long", horns: "antlers", horn: "bark", tail: "puff", tailed: "white", nosed: "pink" },
  wolpertinou: { coat: "bunny-grey", belly: "white", ears: "long", horns: "antlers", horn: "horn", wings: "feather", wing: "goat-brown", tail: "puff", tailed: "white", nosed: "pink", feet: "ochre" },
  nessinette: { coat: "cloth-teal", belly: "mint", nose: "snout", back: "spikes", backed: "mint", tail: "dragon", tailed: ["cloth-teal", "mint"], arms: "flippers", feet: null, tall: 1.15 },
  memphrinou: { coat: "mid-blue", belly: "pale-blue", nose: "snout", back: "mane", backed: ["royal-blue", "pale-blue"], tail: "fish", tailed: ["mid-blue", "royal-blue"], arms: "flippers", feet: null, horns: "two", horn: "pale-blue", crown: bobble },
  basilinou: { coat: "leaf-light", belly: "flame", nose: "beak", nosed: "gold", crown: goldCrown, tail: "dragon", tailed: ["leaf-light", "pine"], wings: "feather", wing: "flag-green", eyes: "shut", feet: "gold" },
  pegasou: { coat: "white", ears: "cat", inside: "pale-blue", nose: "snout", nosed: "pale-blue", wings: "feather", wing: "pale-blue", back: "mane", backed: ["mane-blue", "dusk-blue"], tail: "bushy", tailed: ["mane-blue", "dusk-blue"], feet: "dusk-blue" },
  cerbichou: { coat: "hair-brown", belly: "dog-light", ears: "flop", nose: "muzzle", nosed: "dog-light", heads: true, tail: "cat", tailed: "hair-brown", feet: "dog-light" },
  hydrinette: { coat: "cloth-sky", belly: "ice", nose: "snout", heads: true, tail: "dragon", tailed: ["cloth-sky", "deep-blue"], marks: undefined, back: "spikes", backed: "ice" },
  minotaurin: { coat: "sal-light", belly: "bunny-gold", horns: "bull", horn: "cream", ears: "pointy", nose: "snout", nosed: "pink", tail: "tuft", tailed: ["sal-light", "bark"], feet: "bark", arms: "stubs", crown: tuft("bark") },
  sphinxon: { coat: "unicorn-tan", belly: "cream", ears: "round", nosed: "nose", wings: "feather", wing: "cloth-teal", tail: "tuft", tailed: ["unicorn-tan", "indigo"], crown: () => [ball(0.17, "indigo", 0, 0.05, -0.025, 1), ...both((s) => [block(0.05, 0.19, 0.09, "gold", s * 0.172, -0.09, 0.02, 0.015), block(0.052, 0.03, 0.092, "indigo", s * 0.173, -0.03, 0.02, 0.005)]), move(turnX(prism(8, 0.022, 0.02, "gold"), 1.1), 0, 0.17, 0.12)] },
  cyclopin: { coat: "lilac", belly: "cream", eyes: "one", nosed: "lilac-dark", horns: "one", horn: "cream", arms: "stubs", feet: "lilac-dark", tall: 1.05 },
  salamandrine: { coat: "hair", belly: "flame", marks: "spots", marked: ["flame", "carrot"], tail: "flame", tailed: ["fire", "flame"], nose: "snout", tall: 0.88, feet: "flame", nosed: "hair" },
  follette: { coat: "wisp-blue", belly: "wisp-pale", floats: true, nose: "button", nosed: "wisp-blue", crown: () => [move(cone(0.12, 0.2, "wisp-blue", 9), 0, 0.12, -0.01), move(turnZ(cone(0.05, 0.1, "wisp-pale", 7), -0.4), 0.02, 0.27, 0)], tall: 0.95, arms: "stubs", armed: "wisp-pale" },
  korrigou: { coat: "stone-light", belly: "cream", ears: "pointy", crown: cap("cloth-green", "horn-gold"), arms: "stubs", feet: "bark", nose: "snout", nosed: "stone-light" },
  lutinet: { coat: "skin-5", ears: "pointy", crown: cap("flag-red", "white"), arms: "stubs", armed: "flag-green", feet: "flag-green", belly: undefined, nosed: "pink" },
  trollinet: { coat: "sage", belly: "frost-white", ears: "pointy", nose: "snout", nosed: "sage-dark", crown: flowers, tail: "tuft", tailed: ["sage", "bark"], arms: "stubs", feet: "sage-dark", back: "mane", backed: "bark" },
  gargouillou: { coat: "slate", belly: "steel", ears: "cat", inside: "steel", horns: "two", horn: "steel", wings: "bat", wing: "steel-dark", nose: "snout", tail: "dragon", tailed: ["slate", "steel-dark"], arms: "stubs" },
  tarascou: { coat: "terracotta", belly: "straw", nose: "snout", back: "shell", backed: ["leaf", "straw"], tail: "dragon", tailed: ["terracotta", "straw"], ears: "round", feet: "clay-dark", size: 1.05 },
  vouivrette: { coat: "cloth-rose", belly: "ear-pink", nose: "snout", crown: jewel("ruby"), wings: "bat", wing: "lilac-dark", tail: "dragon", tailed: ["cloth-rose", "lilac-dark"], horns: "two", horn: "horn-gold", feet: "cloth-maroon" },
  selkinou: { coat: "bunny-grey", belly: "white", marks: "spots", marked: "steel-dark", nose: "muzzle", nosed: "white", arms: "flippers", feet: null, tail: "fish", tailed: "bunny-grey", tall: 0.92 },
  hippocampin: { coat: "awning", belly: "blossom", ears: "cat", inside: "blossom", nose: "snout", nosed: "blossom", back: "spikes", backed: "horn-gold", tail: "curl", tailed: ["awning", "blossom"], feet: null, arms: "flippers", armed: "blossom", tall: 1.12 },
  matagotin: { coat: "hair", ears: "cat", tail: "cat", tailed: "hair", nosed: "pink", feet: "hair", crown: () => [move(turnX(prism(14, 0.045, 0.014, "gold"), 1.0), 0, 0.132, 0.142)], cheeks: "cloth-rose" },
  poukinou: { coat: "shadow-2", belly: "lilac", ears: "long", inside: "lilac", tail: "bushy", tailed: ["shadow-2", "lilac"], nosed: "lilac", feet: "lilac", marks: "spots", marked: "wisp-blue" },
  tatzelou: { coat: "carrot", belly: "cream", ears: "cat", marks: "stripes", marked: "terracotta", tail: "dragon", tailed: ["rice", "leaf-light"], nosed: "pink", feet: "cream", back: "spikes", backed: "leaf-light" },
  yulinou: { coat: "steel-dark", belly: "snow", ears: "cat", tail: "cat", tailed: ["steel-dark", "snow"], nosed: "pink", crown: undefined, back: undefined, arms: "stubs", armed: "flag-red", feet: "snow", marks: "stripes", marked: "snow", size: 1.05, horns: undefined },
  ratatoskin: { coat: "hen-red", belly: "cream", ears: "cat", inside: "cream", tail: "bushy", tailed: ["hen-red", "carrot"], nosed: "nose", arms: "stubs", feet: "clay-dark", crown: () => [move(turnZ(block(0.12, 0.075, 0.014, "cloth-cream", 0, 0, 0, 0.003), 0.1), 0.0, -0.11, 0.205), move(turnX(prism(8, 0.016, 0.01, "ruby"), Math.PI / 2), 0, -0.07, 0.212)] },
  plumefeu: { coat: "gold", belly: "cream", nose: "beak", nosed: "flag-red", wings: "feather", wing: "flag-red", tail: "plumes", tailed: ["flag-red", "gold", "mane-pink"], crown: crest("gold", "flag-red", "mane-pink"), feet: "flag-red" },
  rokhinou: { coat: "cloth-khaki", belly: "cloth-cream", nose: "beak", nosed: "ochre", wings: "feather", wing: "goat-brown", tail: "plumes", tailed: ["goat-brown", "cloth-khaki"], crown: () => [move(lathe([[0.17, 0], [0.165, 0.05], [0.12, 0.1], [0, 0.13]], 9, "white"), 0, 0.115, 0)], feet: "ochre", size: 1.2 },
  karkadou: { coat: "concrete", belly: "white", horns: "nose", horn: "horn", ears: "round", nose: "snout", tail: "tuft", tailed: ["concrete", "steel-dark"], feet: "steel-dark", size: 1.08, back: "spikes", backed: "steel" },
  nianou: { coat: "mane-blue", belly: "cream", horns: "one", horn: "gold", back: "ruff", backed: ["royal-blue", "flag-green"], nose: "snout", nosed: "cream", tail: "bushy", tailed: ["royal-blue", "flag-green"], feet: "gold" },
  haetou: { coat: "mint", belly: "cream", back: "ruff", backed: ["deep-blue", "gold"], ears: "round", nose: "snout", nosed: "cream", tail: "curl", tailed: "deep-blue", feet: "gold", crown: jewel("flag-red") },
  alicantin: { coat: "bronze", belly: "gold", nose: "beak", nosed: "gold", wings: "feather", wing: "gold", tail: "plumes", tailed: ["gold", "bronze"], crown: crest("gold"), feet: "gold" },
  carbouclette: { coat: "mud", belly: "cream", ears: "round", nose: "muzzle", crown: jewel("mid-blue"), tail: "cat", tailed: ["mud", "bark"], back: "shell", backed: ["bark", "mud"], feet: "bark" },
  alebrijou: { coat: "mane-pink", belly: "flag-yellow", ears: "cat", inside: "flag-green", horns: "two", horn: "flag-blue", wings: "bat", wing: "carrot", tail: "curl", tailed: ["flag-green", "flag-yellow", "flag-blue", "carrot"], back: "spikes", backed: ["flag-blue", "flag-green", "carrot"], marks: "spots", marked: ["flag-blue", "flag-yellow", "white"], nosed: "flag-blue", feet: "flag-green" },
  squonkinou: { coat: "mouse", belly: "robe-brown", ears: "flop", eyes: "sad", nose: "snout", nosed: "pink", marks: "spots", marked: "robe-brown", feet: "robe-brown", tail: "puff" },
  tombourson: { coat: "cow-grey", belly: "white", ears: "round", inside: "white", nose: "muzzle", nosed: "steel-dark", tail: "puff", tailed: "cow-grey", arms: "stubs", crown: () => [move(turnY(hull([[0, 0, 0.08], [0, 0, -0.08], [0.03, 0.02, 0], [-0.03, 0.02, 0]], "teal-leaf"), 1.1), 0.02, 0.2, 0)] },
  cerceaunet: { coat: "blossom", belly: "white", marks: "stripes", marked: "flag-red", tail: undefined, feet: null, nose: "snout", tall: 0.95, crown: () => Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return bead(0.034, i % 5 < 2 ? "flag-red" : "blossom", Math.sin(a) * 0.27, Math.cos(a) * 0.27 + 0.075, -0.05); }) },
};

export const MERVEILLES: Readonly<Record<string, () => Animal>> = Object.fromEntries(Object.entries(LOOKS).map(([key, look]) => [key, () => merveille(look)]));
