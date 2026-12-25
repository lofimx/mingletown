import type { Usable } from "./ActionTarget";
import { withArticle } from "./Weapons";

/**
 * Something on the map the action button can use (Framework::MapRecord#usables):
 * a container (small, barrel, chest, big_chest, rack), a sign, a weapon to
 * take, a shopkeeper (shop), or someone to talk to who isn't a person (npc).
 */
export interface MapUsable extends Usable {
  /** What it is, from the world's catalogue ("Chest", "Seed sack"). */
  readonly name: string;
  /** The tile a container is drawn as while open (Kenney Tiny), or null. */
  readonly opened: string | null;
  /** A sign's text, or what an npc says, set in the map editor ("" for containers). */
  readonly text: string;
  /** Whether visitors can write on the sign. */
  readonly dynamic: boolean;
  /** A weapon lying about: its kind (Framework::Weapons), or null. */
  readonly weapon: string | null;
  /** What the button says it does, if the world says ("meditate in", "lead"); else the kind's verb. */
  readonly verb?: string;
}

/** The server's `usables` list; anything malformed is left out. */
export function parseUsables(json: unknown): MapUsable[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((u) => {
    if (typeof u !== "object" || u === null) return [];
    const { x, z, kind, name, opened, text, dynamic, weapon, verb } = u as Record<string, unknown>;
    if (!Number.isInteger(x) || !Number.isInteger(z) || typeof kind !== "string") return [];
    return [{
      x: x as number,
      z: z as number,
      kind,
      name: typeof name === "string" ? name : kind,
      opened: typeof opened === "string" ? opened : null,
      text: typeof text === "string" ? text : "",
      dynamic: dynamic === true,
      weapon: typeof weapon === "string" ? weapon : null,
      ...(typeof verb === "string" && verb !== "" ? { verb } : {}),
    }];
  });
}

const VERBS: Readonly<Record<string, string>> = {
  small: "look in", barrel: "open", chest: "open", big_chest: "open", rack: "search", sign: "read", weapon: "take", shop: "shop with",
};

/** What the action button does to something, in words, for the prompt: "open the chest". */
export function actionWords(usable: Pick<MapUsable, "kind" | "name" | "verb">): string {
  if (usable.kind === "npc") return `talk to ${usable.name}`; // a name, not a thing
  // A world that gives its own verb names things as it means them: a capital is a name ("lead Kāḷī the goat").
  if (usable.verb) return `${usable.verb} ${/^\p{Lu}/u.test(usable.name) ? usable.name : `the ${usable.name}`}`;
  return `${VERBS[usable.kind] ?? "use"} the ${usable.name.toLowerCase()}`;
}

/** What a container held, or the weapon you took (the server's `found` message). */
export interface Found {
  readonly opened: boolean;
  readonly coins: number;
  /** The weapon's name, or null. */
  readonly weapon: string | null;
  /** Kept: a claimed name, and something new. */
  readonly kept: boolean;
  /** You already had this weapon (taking one from the map). */
  readonly had: boolean;
}

const KEEP = "Claim your name to keep things you find.";

/** What you found, in words, for the prompt and screen readers. */
export function foundWords(found: Found, usable: Pick<MapUsable, "kind" | "name">): string {
  const it = `the ${usable.name.toLowerCase()}`;
  if (usable.kind === "weapon") {
    const weapon = (found.weapon ?? usable.name).toLowerCase();
    if (found.had) return `You already have ${withArticle(weapon)}.`;
    return found.kept ? `You took the ${weapon}!` : `You picked up the ${weapon}. ${KEEP}`;
  }
  if (!found.opened) return `${capitalise(it)} is already open.`;
  const things = [
    found.coins === 0 ? null : found.coins === 1 ? "a coin" : `${found.coins} coins`,
    found.weapon ? withArticle(found.weapon.toLowerCase()) : null,
  ].filter((t) => t !== null);
  if (things.length === 0) return `Nothing in ${it}.`;
  const what = things.join(" and ");
  return found.kept ? `You found ${what} in ${it}!` : `You found ${what} in ${it}. ${KEEP}`;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
