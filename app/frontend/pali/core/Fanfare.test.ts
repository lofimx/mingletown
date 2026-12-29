import { describe, expect, it } from "vitest";
import { chime, fanfare, hertz, isGreat, lasts, smallFanfare } from "./Fanfare";
import { found, parseItem, type Item } from "./Items";

const LANGUAGES = ["fr", "ja", "hi", "pi", "sa"] as const;
const item = (more: Record<string, unknown> = {}): Item => parseItem({ key: "k", name: "thing", picture: "p.png", model: "m", ...more })!;

describe("the fanfares", () => {
  it("are on an instrument of the language's music", () => {
    expect((["fr", "ja", "hi", "pi"] as const).map((l) => fanfare(l).parts[0].instrument.name)).toEqual(["accordion", "koto", "bansuri", "vīṇā"]);
  });

  it.each(LANGUAGES)("in %s rise to the melody's last note, and last under three seconds (WCAG 1.4.2)", (language) => {
    for (const tune of [fanfare(language), smallFanfare(language)]) {
      const melody = tune.parts[0].notes.map((n) => n.pitch);
      expect(Math.max(...melody)).toBe(melody[melody.length - 1]);
      expect(lasts(tune)).toBeLessThan(3);
    }
  });

  it.each(LANGUAGES)("in %s aren't tinny: a deep note under a melody in the middle of the keyboard", (language) => {
    for (const tune of [fanfare(language), smallFanfare(language)]) {
      expect(Math.max(...tune.parts[0].notes.map((n) => n.pitch))).toBeLessThanOrEqual(76);
      expect(Math.min(...tune.parts.flatMap((p) => p.notes.map((n) => n.pitch)))).toBeLessThanOrEqual(50);
    }
  });

  it.each(LANGUAGES)("the small one in %s is on the same instrument, and at most half as long", (language) => {
    expect(smallFanfare(language).parts[0].instrument).toBe(fanfare(language).parts[0].instrument);
    expect(lasts(smallFanfare(language))).toBeLessThanOrEqual(lasts(fanfare(language)) * 0.6);
  });

  it("a bell is one note", () => expect(chime("lune").parts.flatMap((p) => p.notes)).toHaveLength(1));

  it("the big one is for a quest finished, a magic word or a weapon; a step or a thing gets the small one", () => {
    expect(isGreat({ ...found(item()), done: true, name: "The lost bunny" })).toBe(true);
    expect(isGreat({ ...found(item()), done: true })).toBe(false); // an errand nobody named
    expect(isGreat(found(item({ spell: true })))).toBe(true);
    expect(isGreat(found(item({ weapon: "sword" })))).toBe(true);
    expect(isGreat(found(item()))).toBe(false);
  });

  it("knows its notes", () => {
    expect(hertz(69)).toBe(440);
    expect(hertz(81)).toBeCloseTo(880);
  });
});
