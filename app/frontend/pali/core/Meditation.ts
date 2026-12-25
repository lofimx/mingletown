/** Where meditating at a place can open your eyes (Pali::Usables: travel {to, label}). */
export interface Travel {
  /** The map's slug. */
  readonly to: string;
  /** "Dhamma Sineru, today". */
  readonly label: string;
}

export type MeditateChoice = "stay" | "rise" | "travel";

/** A place to meditate, from the map's raw usables (kind meditate), with where it can take you. */
export interface MeditationPlace {
  readonly x: number;
  readonly z: number;
  readonly travel: Travel | null;
}

export function meditationPlaces(usables: unknown): MeditationPlace[] {
  if (!Array.isArray(usables)) return [];
  return usables.flatMap((u) => {
    if (typeof u !== "object" || u === null) return [];
    const { kind, x, z, travel } = u as Record<string, unknown>;
    if (kind !== "meditate" || !Number.isInteger(x) || !Number.isInteger(z)) return [];
    const t = travel as Record<string, unknown> | null | undefined;
    const way = t && typeof t.to === "string" && typeof t.label === "string" ? { to: t.to, label: t.label } : null;
    return [{ x: x as number, z: z as number, travel: way }];
  });
}

/** What you can do once seated: sit on, get up, and where the place can take you, open your eyes there. */
export function meditateChoices(travel: Travel | null): { choice: MeditateChoice; label: string }[] {
  return [
    { choice: "stay", label: "Keep sitting" },
    ...(travel ? [{ choice: "travel" as const, label: `Open your eyes at ${travel.label}` }] : []),
    { choice: "rise", label: "Get up" },
  ];
}

/** The nearest place (by walking distance, roughly) that leads to +to+. */
export function nearestWay(places: readonly MeditationPlace[], to: string, from: { x: number; z: number }): MeditationPlace | null {
  let best: MeditationPlace | null = null;
  let distance = Infinity;
  for (const place of places) {
    if (place.travel?.to !== to) continue;
    const d = Math.abs(place.x - from.x) + Math.abs(place.z - from.z);
    if (d < distance) [best, distance] = [place, d];
  }
  return best;
}
