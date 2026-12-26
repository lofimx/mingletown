import { LENGTH } from "./Track";

/**
 * What the train passes (pure): the sewers, a cave of crystals, a cavern of
 * giant mushrooms, a lake under the ground, and the sewers again. Always
 * the same at the same place, so a ride carried on looks as it did.
 */
export type ZoneKey = "sewers" | "crystals" | "mushrooms" | "lake";

export interface Zone {
  readonly key: ZoneKey;
  /** In English, for screen readers: "the crystal cave". */
  readonly name: string;
  /** Where it starts, as progress. */
  readonly from: number;
  /** How wide it is (the tunnel's radius), and how far the ground is under the rails. */
  readonly radius: number;
  readonly drop: number;
  readonly wall: string;
  readonly floor: string;
  /** The air's colour, far off. */
  readonly air: string;
  /** The little lights up in the dark. */
  readonly sparks: string;
}

const SEWERS = { key: "sewers", name: "the sewers", radius: 4.6, drop: 0, wall: "#a98bd6", floor: "#6d5a96", air: "#3a2d5c", sparks: "#ffd98a" } as const;

export const ZONES: readonly Zone[] = [
  { ...SEWERS, from: 0 },
  { key: "crystals", name: "the crystal cave", from: 0.2, radius: 10, drop: 2.4, wall: "#4a5fa8", floor: "#34427a", air: "#24305f", sparks: "#a8f0ff" },
  { key: "mushrooms", name: "the mushroom cavern", from: 0.41, radius: 11.5, drop: 2.8, wall: "#54407c", floor: "#5f8a58", air: "#33285a", sparks: "#ffb3e6" },
  { key: "lake", name: "the underground lake", from: 0.63, radius: 12.5, drop: 3, wall: "#356078", floor: "#4fb3d9", air: "#1f4258", sparks: "#d8fff4" },
  { ...SEWERS, from: 0.84 },
];

export const zoneAt = (progress: number): Zone => ZONES.reduce((found, z) => (progress >= z.from ? z : found), ZONES[0]);

const BLEND = 26; // units over which one zone becomes the next

/** The tunnel at +d+: between two zones, a little of each. */
export function tunnelAt(d: number): { readonly from: Zone; readonly to: Zone; readonly t: number; readonly radius: number; readonly drop: number } {
  const next = ZONES.find((z) => z.from > 0 && Math.abs(d - z.from * LENGTH) < BLEND / 2);
  const to = next ?? zoneAt(d / LENGTH);
  const from = next ? ZONES[ZONES.indexOf(next) - 1] : to;
  const raw = next ? (d - next.from * LENGTH) / BLEND + 0.5 : 1;
  const t = raw * raw * (3 - 2 * raw);
  return { from, to, t, radius: from.radius + (to.radius - from.radius) * t, drop: from.drop + (to.drop - from.drop) * t };
}

export interface Prop {
  /** Under the assets. */
  readonly model: string;
  /** Across the track (+ to the left), and up from the ground. */
  readonly side: number;
  readonly up: number;
  readonly scale: number;
  readonly turn: number;
  /** What it does by itself. */
  readonly does: "nothing" | "bob" | "spin" | "drift";
}

export const EVERY = 5; // units between one row of props and the next

type Kind = readonly [model: string, scale: number, does: Prop["does"], up?: number];

/** By the walls, and (rarer, livelier) nearer the rails. */
const KINDS: Readonly<Record<ZoneKey, { readonly wall: readonly Kind[]; readonly near: readonly Kind[] }>> = {
  sewers: { wall: [["sewer-pipe", 1.4, "nothing"], ["sewer-lamp", 1.5, "nothing"], ["lantern-mushroom", 1.3, "nothing"], ["sewer-pipe", 1.1, "nothing"]], near: [["rubber-duck", 1.6, "bob"], ["animals/lapereau", 1.8, "nothing"], ["toadstools", 1.6, "nothing"]] },
  crystals: { wall: [["crystal", 3.4, "nothing"], ["stalagmite", 3, "nothing"], ["crystal", 5, "nothing"], ["crystal", 2.4, "nothing"]], near: [["rubis", 1.6, "spin", 1.6], ["crystal", 1.6, "nothing"], ["etoile", 3, "spin", 2.2]] },
  mushrooms: { wall: [["lantern-mushroom", 4.6, "nothing"], ["giant-flower", 3.4, "nothing"], ["mushroom-house", 1.4, "nothing"], ["toadstools", 4.5, "nothing"]], near: [["animals/champignon", 2.4, "nothing"], ["lantern-mushroom", 2.2, "nothing"], ["lanterns", 1.8, "bob", 1.4]] },
  lake: { wall: [["stalagmite", 4, "nothing"], ["crystal", 3, "nothing"], ["cloud", 2.2, "drift", 5]], near: [["rubber-duck", 3.4, "bob"], ["pictures/bateau", 3, "bob"], ["pictures/poisson", 2, "bob", 0.6], ["rubber-duck", 6, "bob"]] },
};

/** A number from 0 up to 1, always the same for the same +n+ and +salt+. */
export function chance(n: number, salt: number): number {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** What stands in row +n+ (EVERY units each): something by each wall, and now and then something nearer. None by the stations' platforms. */
export function propsIn(n: number): Prop[] {
  const d = n * EVERY;
  if (d < 20 || d > LENGTH - 20) return [];
  const { to: zone, radius } = tunnelAt(d);
  const prop = ([model, scale, does, up = 0]: Kind, side: number, salt: number): Prop => ({ model, side, up, does, scale: scale * (0.8 + chance(n, salt) * 0.4), turn: chance(n, salt + 1) * Math.PI * 2 });
  const pick = (kinds: readonly Kind[], salt: number): Kind => kinds[Math.floor(chance(n, salt) * kinds.length)];
  const { wall, near } = KINDS[zone.key];
  const sides = [1, -1].map((s, i) => prop(pick(wall, 10 + i), s * (radius * (0.72 + chance(n, 20 + i) * 0.14)), 30 + i * 2));
  const side = chance(n, 40) < 0.5 ? 1 : -1;
  return [...sides, ...(chance(n, 41) < 0.4 ? [prop(pick(near, 42), side * (2.4 + chance(n, 43) * Math.max(0, radius * 0.6 - 2.4)), 44)] : [])];
}

export const MODELS: readonly string[] = [...new Set(Object.values(KINDS).flatMap(({ wall, near }) => [...wall, ...near].map(([model]) => model)))];
