import { describe, expect, it } from "vitest";
import { japaneseLine } from "./japaneseLine";

describe("japaneseLine", () => {
  it("reads words apart by spaces, readings in brackets, particles and punctuation", () => {
    expect(japaneseLine("学校[がっこう] は どこ？")).toEqual([
      { text: "学校", reading: "がっこう", grammar: null },
      { text: "は", reading: "は", grammar: "particle" },
      { text: "どこ", reading: "どこ", grammar: null },
      { text: "？", reading: null, grammar: null },
    ]);
  });

  it("a kanji word without its reading has none", () => {
    expect(japaneseLine("学校")).toEqual([{ text: "学校", reading: null, grammar: null }]);
  });
});
