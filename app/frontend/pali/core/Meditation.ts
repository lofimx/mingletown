import { REGION_NAMES, REGIONS, type RegionKey } from "./MapData";

/** Where meditating at a place can open your eyes (Pali::Usables: travel [{to, label, flag}]). */
export interface Travel {
  /** The map's slug. */
  readonly to: string;
  /** "Jetavana, in the time of the Buddha"; "Dhamma Suttama, Québec". */
  readonly label: string;
  /** The country a journey goes to; null for time travel, in the same country. */
  readonly flag: RegionKey | null;
}

/** What you choose, seated: sit on, get up, or open your eyes on another map. */
export type MeditateChoice = { readonly kind: "stay" | "rise" } | { readonly kind: "travel"; readonly to: string };

/** A place to meditate, from the map's raw usables (kind meditate), with where it can take you. */
export interface MeditationPlace {
  readonly x: number;
  readonly z: number;
  readonly travel: readonly Travel[];
}

export function meditationPlaces(usables: unknown): MeditationPlace[] {
  if (!Array.isArray(usables)) return [];
  return usables.flatMap((u) => {
    if (typeof u !== "object" || u === null) return [];
    const { kind, x, z, travel } = u as Record<string, unknown>;
    if (kind !== "meditate" || !Number.isInteger(x) || !Number.isInteger(z)) return [];
    return [{ x: x as number, z: z as number, travel: Array.isArray(travel) ? travel.flatMap((t) => parseTravel(t) ?? []) : [] }];
  });
}

function parseTravel(json: unknown): Travel | null {
  const { to, label, flag } = (json ?? {}) as Record<string, unknown>;
  if (typeof to !== "string" || typeof label !== "string") return null;
  return { to, label, flag: REGIONS.find((r) => r === flag) ?? null };
}

/** What you can do once seated: sit on; where in time the place can take you, open your eyes there; get up. Journeys to other countries are a group of their own. */
export function meditateChoices(travel: readonly Travel[]): { choices: { choice: MeditateChoice; label: string }[]; journeys: Journey[] } {
  return {
    choices: [
      { choice: { kind: "stay" }, label: "Keep sitting" },
      ...travel.filter((t) => t.flag === null).map((t) => ({ choice: { kind: "travel" as const, to: t.to }, label: `Open your eyes at ${t.label}` })),
      { choice: { kind: "rise" }, label: "Get up" },
    ],
    journeys: travel.flatMap((t) => (t.flag ? [journey(t, t.flag)] : [])),
  };
}

/** A country's flag to travel by: its name to see, and in full for its button. */
export interface Journey {
  readonly to: string;
  readonly flag: RegionKey;
  /** "Québec". */
  readonly name: string;
  /** "Québec: Dhamma Suttama". */
  readonly fullName: string;
}

function journey({ to, label }: Travel, flag: RegionKey): Journey {
  const name = REGION_NAMES[flag];
  return { to, flag, name, fullName: `${name}: ${label.replace(`, ${name}`, "")}` };
}

/** The nearest place (by walking distance, roughly) that leads to +to+. */
export function nearestWay(places: readonly MeditationPlace[], to: string, from: { x: number; z: number }): MeditationPlace | null {
  let best: MeditationPlace | null = null;
  let distance = Infinity;
  for (const place of places) {
    if (!place.travel.some((t) => t.to === to)) continue;
    const d = Math.abs(place.x - from.x) + Math.abs(place.z - from.z);
    if (d < distance) [best, distance] = [place, d];
  }
  return best;
}
