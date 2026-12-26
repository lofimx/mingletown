import catalogue from "./catalogue.json";
import type { Token } from "./Conversation";
import type { LanguageCode } from "./Languages";
import pictures from "./pictures.json";

/** Something to show while it's talked about. Paths are under the assets URL. */
export interface Picture {
  readonly kind: "item" | "person" | "thing" | "verb" | "colour" | "number";
  /** The model shown; for a verb, none: your own character acts it out. */
  readonly model: string | null;
  /** A still of it, where there is one. */
  readonly still: string | null;
  /** Its word, to read and hear ("une pomme"), canonical. */
  readonly word: string;
  /** In English. */
  readonly name: string;
  readonly clip?: string;
  /** Acted out once and held (lying down), not over and over. */
  readonly hold?: boolean;
  /** The model of what a verb is done with. */
  readonly prop?: string;
}

/** Someone who may be talked about, and their name in each language. */
export interface Named {
  readonly id: string;
  readonly names: Readonly<Record<string, string>>;
}

interface Entry { readonly fr: string; readonly en: string; readonly model?: string; readonly kind?: string; readonly clip?: string; readonly with?: string; readonly hold?: boolean }
interface Known { readonly name: string; readonly words?: Readonly<Record<string, string>>; readonly model?: string }

const THINGS = pictures.things as Readonly<Record<string, Entry>>;
const VERBS = pictures.verbs as Readonly<Record<string, Entry>>;
const ITEMS = catalogue.items as unknown as Readonly<Record<string, Known>>;
const MODELS = catalogue.models as unknown as Readonly<Record<string, Known>>;

/** A picture's file: its word without accents ("gâteau": gateau). */
export const fileOf = (word: string): string => word.replaceAll("œ", "oe").normalize("NFD").replace(/\p{M}/gu, "");

const modelOf = (key: string): string => THINGS[key].model ?? `pictures/${fileOf(key)}`;

function thing(key: string): Picture {
  const { fr, en, model, kind } = THINGS[key];
  const drawn = modelOf(key);
  return { kind: kind === "colour" || kind === "number" ? kind : "thing", model: drawn, still: model ? stillOf(model) : `${drawn}.png`, word: fr, name: en };
}

function verb(key: string): Picture {
  const { fr, en, clip, with: prop, hold } = VERBS[key];
  return { kind: "verb", model: null, still: null, word: fr, name: en, clip, ...(hold ? { hold } : {}), ...(prop ? { prop: modelOf(prop) } : {}) };
}

/** The still already made of a model: an item's, or a person's portrait. */
function stillOf(model: string): string | null {
  if (model.startsWith("characters/")) return `characters/previews/${model.split("/").pop()}.png`;
  return model in ITEMS ? `items/${model}.png` : null;
}

/** Words that name a thing of the world, by language: things to carry first, then what stands about. */
const NAMED = new Map<string, Picture>();
for (const [kind, all] of [["item", ITEMS], ["thing", MODELS]] as const) {
  for (const [key, { name, words = {}, model }] of Object.entries(all)) {
    if (key.startsWith("ground/")) continue;
    for (const [code, word] of Object.entries(words)) {
      const at = `${code.split("-")[0]} ${word.toLowerCase()}`;
      if (!NAMED.has(at) && code !== "ja-Hira") NAMED.set(at, { kind, model: model ?? key, still: kind === "item" ? `items/${key}.png` : null, word, name });
    }
  }
}

/** The picture of one word, by its dictionary form, or null. */
export function pictureOf(lemma: string, code: LanguageCode): Picture | null {
  const word = lemma.toLowerCase().replace(/^(se |s')/, "");
  if (code === "fr") {
    if (word in THINGS) return thing(word);
    if (word in VERBS) return verb(word);
  }
  return NAMED.get(`${code} ${word}`) ?? null;
}

/** Things only ever spoken of as several, whose dictionary form may be given as one ("lunettes": lunette). */
const pictureOfMany = (text: string, code: LanguageCode): Picture | null => (code === "fr" && THINGS[text.toLowerCase()]?.fr.startsWith("des ") ? pictureOf(text, code) : null);

/** The +people+ named in +text+ (by their whole name, or its last word: "Levain"), in the order they're named. */
export function peopleIn(text: string, code: LanguageCode, people: readonly Named[]): Picture[] {
  return people.flatMap(({ id, names }) => {
    const name = names[code];
    if (!name) return [];
    const at = [name, name.split(" ").pop()!].map((n) => text.search(new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`, "u"))).find((i) => i >= 0);
    return at === undefined ? [] : [{ at, picture: { kind: "person", model: `characters/npc/${id}`, still: `characters/previews/${id}.png`, word: name, name } as const }];
  }).sort((a, b) => a.at - b.at).map(({ picture }) => picture);
}

const ORDER = ["thing", "verb", "colour", "number"] as const;

/**
 * What to show of a line, best first: something a quest is about (+wanted+,
 * item keys), whoever it names, then things, what's done, colours and
 * numbers, in the order they're said.
 */
export function picturesIn(tokens: readonly Token[], code: LanguageCode, people: readonly Named[] = [], wanted: readonly string[] = []): Picture[] {
  const said = tokens.flatMap((t) => (t.lemma ? pictureOf(t.lemma, code) ?? pictureOfMany(t.text, code) ?? [] : []));
  const quest = wanted.flatMap((key) => {
    const word = ITEMS[key]?.words?.[code]?.toLowerCase();
    return word && tokens.some((t) => t.text.toLowerCase() === word || t.lemma?.toLowerCase() === word) ? [NAMED.get(`${code} ${word}`)!] : [];
  });
  const rank = (p: Picture) => ORDER.indexOf((p.kind === "item" ? "thing" : p.kind) as (typeof ORDER)[number]);
  const rest = said.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map(({ p }) => p);
  const all = [...quest, ...peopleIn(tokens.map((t) => t.text).join(" "), code, people), ...rest];
  return all.filter((p, i) => all.findIndex((q) => q.word === p.word) === i);
}
