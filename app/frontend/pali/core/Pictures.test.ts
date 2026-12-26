import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import catalogue from "./catalogue.json";
import type { Token } from "./Conversation";
import { fileOf, peopleIn, pictureOf, picturesIn } from "./Pictures";
import pictures from "./pictures.json";
import { PICTURES } from "../../../../script/pali/models/pictures";

const said = (...words: (string | [text: string, lemma: string])[]): Token[] =>
  words.map((w) => (typeof w === "string" ? { text: w, lemma: w, gloss: "x", grammar: null, reading: null } : { text: w[0], lemma: w[1], gloss: "x", grammar: null, reading: null }));
const PEOPLE = [{ id: "ga_noisette", names: { fr: "Noisette" } }, { id: "ga_levain", names: { fr: "Monsieur Levain" } }];

describe("pictures of words", () => {
  it("every word has a model that's been built, and every model made is a word's", () => {
    const things = Object.entries(pictures.things) as [string, { model?: string }][];
    expect(things.filter(([, t]) => !t.model).map(([word]) => fileOf(word)).sort()).toEqual(Object.keys(PICTURES).sort());
    for (const [word, { model }] of things) {
      const file = `public/pali/assets/${model ?? `pictures/${fileOf(word)}`}`;
      expect(existsSync(`${file}.glb`), file).toBe(true);
      if (!model) expect(existsSync(`${file}.png`), file).toBe(true);
    }
  });

  it("a verb's thing has a picture", () => {
    for (const verb of Object.values(pictures.verbs) as { with?: string }[]) if (verb.with) expect(Object.keys(pictures.things)).toContain(verb.with);
  });

  it("finds a word by its dictionary form", () => {
    expect(pictureOf("gâteau", "fr")).toMatchObject({ model: "pictures/gateau", still: "pictures/gateau.png", word: "un gâteau", name: "a cake" });
    expect(pictureOf("s'asseoir", "fr")).toMatchObject({ kind: "verb", clip: "sit", hold: true });
    expect(pictureOf("manger", "fr")).toMatchObject({ model: null, clip: "interact-right", prop: "pictures/pomme" });
    expect(pictureOf("liberté", "fr")).toBeNull();
  });

  it("knows the world's own things in every language", () => {
    expect(pictureOf("ajā", "pi")?.model).toBe(catalogue.items.goat.model);
    expect(pictureOf("baguette", "fr")?.still).toBe("items/baguette.png");
  });

  it("isn't fooled by a verb that looks like a thing, and knows scissors by more than one", () => {
    expect(picturesIn(said(["ferme", "fermer"]), "fr")).toEqual([]);
    expect(picturesIn(said(["ciseaux", "ciseau"]), "fr").map((p) => p.word)).toEqual(["des ciseaux"]);
  });

  it("shows what a quest is about first, then who's named, then things, verbs and colours", () => {
    const line = said(["mangent", "manger"], ["rouges", "rouge"], ["pommes", "pomme"], "Noisette", "menthe");
    expect(picturesIn(line, "fr", PEOPLE, ["menthe"]).map((p) => p.word)).toEqual(["menthe", "Noisette", "une pomme", "manger", "rouge"]);
    expect(picturesIn(line, "fr").map((p) => p.word)).toEqual(["une pomme", "menthe", "manger", "rouge"]);
    expect(picturesIn(said("bonjour"), "fr", PEOPLE)).toEqual([]);
  });

  it("knows people by their whole name or its last word, and not inside another", () => {
    expect(peopleIn("Tu connais Levain ?", "fr", PEOPLE).map((p) => p.word)).toEqual(["Monsieur Levain"]);
    expect(peopleIn("des Noisettes", "fr", PEOPLE)).toEqual([]);
  });
});
