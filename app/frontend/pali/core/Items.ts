/** Something a player carries (Pali::Catalogue::Item#as_wire): the clay bowl, Kāḷī on her rope. */
export interface Item {
  readonly key: string;
  /** In English: "clay bowl", "Kāḷī the goat". */
  readonly name: string;
  /** How it is counted, where "a <name>" won't do: "two baguettes". */
  readonly phrase?: string;
  /** Its word in each language, canonical (Writing.catalogueWord reads them). */
  readonly words: Readonly<Record<string, string>>;
  /** Its model (a catalogue key): what's drawn following you. */
  readonly model: string;
  /** Its picture, under the assets URL. */
  readonly picture: string;
  /** An animal led on a rope, drawn following you. */
  readonly follows: boolean;
  /** What taking it is called: "lead", "take". */
  readonly verb: string;
  /** A magic word of the dream realm (core/Spells): saying its word casts it. */
  readonly spell?: true;
  /** A weapon to fight with in the dream realm (a Framework::Weapons kind). */
  readonly weapon?: string;
  /** Something to eat, for all your hearts back. */
  readonly eat?: "meal" | "snack";
}

/** Something on the map to take (usables of kind take), and the item it gives (and whether it would follow you). */
export interface ItemSource {
  readonly x: number;
  readonly z: number;
  readonly item: string;
  readonly follows: boolean;
  /** There's always another one. */
  readonly plenty: boolean;
}

export function itemSources(usables: unknown): ItemSource[] {
  if (!Array.isArray(usables)) return [];
  return usables.flatMap((u) => {
    const { kind, x, z, item, follows, plenty } = (u ?? {}) as Record<string, unknown>;
    return kind === "take" && Number.isInteger(x) && Number.isInteger(z) && typeof item === "string"
      ? [{ x: x as number, z: z as number, item, follows: follows === true, plenty: plenty === true }] : [];
  });
}

const goldCoins = (n: number): string => (n === 1 ? "a gold coin" : `${n} gold coins`);

/** Why something couldn't be taken (the channel's not_taken reason), in English: +name+ is what the map calls it. */
export function notTakenWords(reason: string, name: string, follows: boolean): string {
  const it = /^\p{Lu}/u.test(name) ? name : `the ${name}`;
  const It = it.charAt(0).toUpperCase() + it.slice(1);
  if (reason === "carried") return follows ? `${It} is already following you.` : `You already have ${it}.`;
  return follows ? `${It} won't come with you now.` : `You can't take ${it} now.`;
}

/** A quest step finished (the channel's `quest`): by an NPC (their persona id), or by you (by null). */
export interface QuestOutcome {
  readonly quest: string;
  readonly step: string;
  readonly done: boolean;
  readonly given: readonly Item[];
  readonly taken: readonly Item[];
  readonly by: string | null;
  /** Gold coins it paid; less than none: what it cost. */
  readonly coins: number;
  /** You ate: your hearts are full again. */
  readonly fed: boolean;
  /** A finished quest's name, and what to show for it (Pali::Quest#trophies). */
  readonly name: string | null;
  readonly trophies: readonly Item[];
  /** How many of the quest's steps are done now, of how many; none for an errand, or no quest. */
  readonly progress: readonly [done: number, of: number] | null;
  /** What's next in the quest, as sent (Journal's parseNext reads it). */
  readonly next: unknown;
}

/** Something that came into the bag for no quest. */
export const found = (item: Item): QuestOutcome => ({ quest: "", step: "", done: false, given: [item], taken: [], by: null, coins: 0, fed: false, name: null, trophies: [], progress: null, next: null });

export function parseItem(json: unknown): Item | null {
  if (typeof json !== "object" || json === null) return null;
  const i = json as Record<string, unknown>;
  if (typeof i.key !== "string" || typeof i.name !== "string" || typeof i.picture !== "string" || typeof i.model !== "string") return null;
  const words: Record<string, string> = {};
  if (typeof i.words === "object" && i.words !== null) {
    for (const [code, word] of Object.entries(i.words)) if (typeof word === "string") words[code] = word;
  }
  return { key: i.key, name: i.name, ...(typeof i.phrase === "string" ? { phrase: i.phrase } : {}), words, model: i.model, picture: i.picture, follows: i.follows === true, verb: typeof i.verb === "string" ? i.verb : "take", ...(i.spell === true ? { spell: true } : {}), ...(typeof i.weapon === "string" ? { weapon: i.weapon } : {}), ...(i.eat === "meal" || i.eat === "snack" ? { eat: i.eat } : {}) };
}

export function parseItems(json: unknown): Item[] {
  return Array.isArray(json) ? json.flatMap((i) => parseItem(i) ?? []) : [];
}

export function parseOutcome(json: unknown): QuestOutcome | null {
  if (typeof json !== "object" || json === null) return null;
  const o = json as Record<string, unknown>;
  if (typeof o.quest !== "string" || typeof o.step !== "string") return null;
  return {
    quest: o.quest, step: o.step, done: o.done === true,
    given: parseItems(o.given), taken: parseItems(o.taken), by: typeof o.by === "string" ? o.by : null,
    coins: Number(o.coins) || 0, fed: o.fed === true, name: typeof o.name === "string" ? o.name : null, trophies: parseItems(o.trophies),
    progress: Array.isArray(o.progress) && o.progress.length === 2 ? [Number(o.progress[0]) || 0, Number(o.progress[1]) || 0] : null,
    next: o.next ?? null,
  };
}

/** The bag after an outcome: what was taken gone, what was given added (once each, oldest first). */
export function bagAfter(bag: readonly Item[], outcome: QuestOutcome): Item[] {
  const taken = new Set(outcome.taken.map((i) => i.key));
  const kept = bag.filter((i) => !taken.has(i.key));
  return [...kept, ...outcome.given.filter((g) => !kept.some((i) => i.key === g.key))];
}

/** "a clay bowl"; a name ("Kāḷī the goat") as it is; or its own phrase ("two baguettes"). */
export function itemPhrase(item: Item): string {
  if (item.phrase) return item.phrase;
  return /^\p{Lu}/u.test(item.name) ? item.name : `${/^[aeiou]/i.test(item.name) ? "an" : "a"} ${item.name}`;
}

/**
 * What an outcome means, in English, one sentence per item, for the notes
 * and screen readers: "Nandā takes Kāḷī the goat." "Bhaddā gives you a
 * clay bowl." Something given for an action of yours follows you, or is
 * yours. +by+ is the NPC's name, in Latin letters.
 */
export function outcomeWords(outcome: QuestOutcome, by: string | null): string[] {
  const taken = outcome.taken.map((item) => `${by ?? "Someone"} takes ${item.follows ? item.name : `the ${item.name}`}.`);
  const given = outcome.given.map((item) => {
    if (item.spell) return `${by ?? "Someone"} teaches you ${Object.values(item.words).some((w) => w.includes(" ")) ? "some magic words" : "a magic word"}: ${item.name}!`;
    if (by) return `${by} gives you ${itemPhrase(item)}.`;
    return item.follows ? `${item.name} follows you.` : `You have ${itemPhrase(item)}.`;
  });
  const paid = outcome.coins < 0 ? [`You pay ${goldCoins(-outcome.coins)}.`] : [];
  const coins = outcome.coins > 0 ? [`${by ?? "Someone"} gives you ${goldCoins(outcome.coins)}.`] : [];
  return [...paid, ...taken, ...given, ...coins, ...(outcome.fed ? ["Delicious! Your hearts are full."] : [])];
}
