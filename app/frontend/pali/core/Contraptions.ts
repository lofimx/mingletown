import type { Vec2 } from "../../framework/grid/types";

/** A way a zipline or a slide goes. */
export interface Way {
  readonly to: string;
  readonly label: string;
}

/** What a usable of the witch's castle does (Pali::Usables), beyond its kind. */
export interface Contraption extends Vec2 {
  readonly kind: string;
  readonly ways: readonly Way[];
  /** Where it sends you (a trampoline, crystal steps). */
  readonly hop: Vec2 | null;
  /** The cell of what comes and goes as it's used. */
  readonly shows: Vec2 | null;
  /** How far a ladder slides, from column to column. */
  readonly rail: readonly [from: number, to: number] | null;
  /** Out of reach from the floor. */
  readonly high: boolean;
}

const cell = (json: unknown): Vec2 | null => {
  const { x, z } = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  return Number.isInteger(x) && Number.isInteger(z) ? { x: x as number, z: z as number } : null;
};

/** The map's usables, by cell ("x,z"), with what the castle's need. */
export function contraptions(usables: unknown): Map<string, Contraption> {
  const all = new Map<string, Contraption>();
  for (const u of Array.isArray(usables) ? (usables as unknown[]) : []) {
    const at = cell(u);
    if (!at) continue;
    const { kind, ways, to, shows, rail, high } = u as Record<string, unknown>;
    all.set(`${at.x},${at.z}`, {
      ...at, kind: String(kind), hop: cell(to), shows: cell(shows), high: high === true,
      ways: (Array.isArray(ways) ? ways : []).flatMap((w: Record<string, unknown> | null) => (typeof w?.to === "string" && typeof w.label === "string" ? [{ to: w.to, label: w.label }] : [])),
      rail: Array.isArray(rail) && rail.length === 2 && rail.every(Number.isInteger) ? [rail[0] as number, rail[1] as number] : null,
    });
  }
  return all;
}

/** Whether you can get at it: what's high up, only from up high (a table, a ladder's top); what sends you up, only from below. */
export function withinReach({ high, kind }: Contraption, raised: boolean): boolean {
  return raised ? high || kind !== "hop" : !high;
}
