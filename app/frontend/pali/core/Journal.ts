import { parseToken, type Token } from "./Conversation";
import { parseCards, type Cards } from "./Reading";
import { parseItems, type Item } from "./Items";

/** What a mark over someone's head means (Pali::Journal::MARKS), the most pressing first. */
export const MARKS = {
  next: "has a quest for you, or is next in one",
  heart: "loves everybody, and has something for you",
  read: "has something for you to read",
  offer: "always has something for you",
  wait: "is waiting for something from you",
  talk: "you haven't talked to them yet",
} as const;
export type Mark = keyof typeof MARKS;
const isMark = (json: unknown): json is Mark => typeof json === "string" && Object.hasOwn(MARKS, json);

/** What to do next in a quest: people to see or things to find, and a hint in English and (where only one language is spoken) in its words. */
export interface Next {
  readonly people: readonly { readonly id: string; readonly name: string }[];
  readonly things: readonly Item[];
  readonly hint: string | null;
  readonly words: readonly Token[];
}

export interface QuestEntry {
  readonly id: string;
  readonly state: "done" | "current" | "unknown";
  /** The country it's in, as the list is grouped. */
  readonly place: string;
  readonly reading: boolean;
  /** In English; none for a quest not heard of yet. */
  readonly name: string | null;
  /** In the place's own language, where it has only one. */
  readonly title: readonly Token[];
  readonly progress: readonly [done: number, of: number];
  readonly trophies: readonly Item[];
  readonly next: Next | null;
}

/** Someone brought along by a quest (Pali::Escort): following you, or brought home to a cell of a map. */
export interface Escort {
  readonly state: "following" | "settled";
  readonly map: string;
  readonly era: string;
  readonly rot: number;
  readonly model: string;
  /** What talking to them needs, as a map's usables have it. */
  readonly usable: Readonly<Record<string, unknown>> & { readonly npc: string; readonly name: string; readonly x: number; readonly z: number };
}

/** Where you are with every quest (Pali::Journal). */
export interface Journal {
  readonly quests: readonly QuestEntry[];
  readonly marks: Readonly<Record<string, Mark>>;
  readonly up: Next | null;
  /** Cards to read, by who holds them up here. */
  readonly cards: Cards;
  readonly escorts: readonly Escort[];
}

const list = (json: unknown): Record<string, unknown>[] => (Array.isArray(json) ? json.filter((e) => typeof e === "object" && e !== null) : []);
const string = (json: unknown): string | null => (typeof json === "string" && json !== "" ? json : null);
const tokens = (json: unknown): Token[] => list(json).flatMap((t) => parseToken(t) ?? []);

export function parseNext(json: unknown): Next | null {
  if (typeof json !== "object" || json === null) return null;
  const n = json as Record<string, unknown>;
  return {
    people: list(n.people).flatMap(({ id, name }) => (typeof id === "string" && typeof name === "string" ? [{ id, name }] : [])),
    things: parseItems(n.things), hint: string(n.hint), words: tokens(n.words),
  };
}

function parseEntry(q: Record<string, unknown>): QuestEntry[] {
  if (typeof q.id !== "string" || (q.state !== "done" && q.state !== "current" && q.state !== "unknown")) return [];
  const [done, of] = Array.isArray(q.progress) ? q.progress.map(Number) : [0, 0];
  return [{ id: q.id, state: q.state, place: string(q.place) ?? "", reading: q.reading === true, name: string(q.name), title: tokens(q.title), progress: [done || 0, of || 0], trophies: parseItems(q.trophies), next: parseNext(q.next) }];
}

function parseEscort(e: Record<string, unknown>): Escort[] {
  const usable = e.usable as Escort["usable"] | undefined;
  if ((e.state !== "following" && e.state !== "settled") || typeof e.map !== "string" || typeof e.model !== "string" || typeof usable?.npc !== "string") return [];
  return [{ state: e.state, map: e.map, era: String(e.era), rot: Number(e.rot) || 0, model: e.model, usable }];
}

export function parseJournal(json: unknown): Journal {
  const j = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  const marks = Object.entries((j.marks ?? {}) as Record<string, unknown>).filter((m): m is [string, Mark] => isMark(m[1]));
  return { quests: list(j.quests).flatMap(parseEntry), marks: Object.fromEntries(marks), up: parseNext(j.up), cards: parseCards(j.cards), escorts: list(j.escorts).flatMap(parseEscort) };
}

/** Quests by place, each with those going on first, then those done, then those yet to be found. */
export function byPlace(quests: readonly QuestEntry[]): readonly (readonly [place: string, quests: readonly QuestEntry[]])[] {
  const order = { current: 0, done: 1, unknown: 2 };
  const places = [...new Set(quests.map((q) => q.place))];
  return places.map((place) => [place, quests.filter((q) => q.place === place).sort((a, b) => order[a.state] - order[b.state])] as const);
}

/** "Step 2 of 3 done. Next: look for Noisette…", for the log and the announcer. */
export function stepWords([done, of]: readonly [number, number], next: Next | null): string {
  return `Step ${done} of ${of} done!${next?.hint ? ` Next: ${next.hint}` : ""}`;
}
