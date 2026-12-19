import type { Usable } from "./ActionTarget";

/**
 * Something on the map the action button can use (Framework::MapRecord#usables):
 * a container (small, barrel, chest, big_chest) or a sign.
 */
export interface MapUsable extends Usable {
  /** What it is, from the world's catalogue ("Chest", "Seed sack"). */
  readonly name: string;
  /** The tile a container is drawn as while open (Kenney Tiny), or null. */
  readonly opened: string | null;
  /** A sign's text, set in the map editor ("" for containers). */
  readonly text: string;
  /** Whether visitors can write on the sign. */
  readonly dynamic: boolean;
}

/** The server's `usables` list; anything malformed is left out. */
export function parseUsables(json: unknown): MapUsable[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((u) => {
    if (typeof u !== "object" || u === null) return [];
    const { x, z, kind, name, opened, text, dynamic } = u as Record<string, unknown>;
    if (!Number.isInteger(x) || !Number.isInteger(z) || typeof kind !== "string") return [];
    return [{
      x: x as number,
      z: z as number,
      kind,
      name: typeof name === "string" ? name : kind,
      opened: typeof opened === "string" ? opened : null,
      text: typeof text === "string" ? text : "",
      dynamic: dynamic === true,
    }];
  });
}

const VERBS: Readonly<Record<string, string>> = { small: "look in", barrel: "open", chest: "open", big_chest: "open", sign: "read" };

/** What the action button does to something, in words, for the prompt: "open the chest". */
export function actionWords(usable: Pick<MapUsable, "kind" | "name">): string {
  return `${VERBS[usable.kind] ?? "use"} the ${usable.name.toLowerCase()}`;
}

/** What a container held (the server's `found` message). */
export interface Found {
  readonly opened: boolean;
  readonly coins: number;
  readonly kept: boolean;
}

/** What you found, in words, for the prompt and screen readers. */
export function foundWords(found: Found, name: string): string {
  const it = `the ${name.toLowerCase()}`;
  if (!found.opened) return `${capitalise(it)} is already open.`;
  if (found.coins === 0) return `Nothing in ${it}.`;
  const coins = found.coins === 1 ? "a coin" : `${found.coins} coins`;
  return found.kept ? `You found ${coins} in ${it}!` : `You found ${coins} in ${it}. Claim your name to keep coins you find.`;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
