import { describe, expect, it } from "vitest";
import { shuffled, summary, validCandidates, type Rating } from "./Compare";

const kitten = { engine: "kitten-nano", voice: "priya", feed: "phonemes" };
const piper = { engine: "piper", voice: "pratham", feed: "phonemes" };

describe("Compare", () => {
  it("shuffles without losing or repeating anything", () => {
    const seq = [0.9, 0.1, 0.5];
    let i = 0;
    const out = shuffled([1, 2, 3, 4], () => seq[i++ % seq.length]);
    expect([...out].sort()).toEqual([1, 2, 3, 4]);
    expect(out).not.toEqual([1, 2, 3, 4]);
  });

  it("takes two to four different voices", () => {
    expect(validCandidates([kitten])).toMatch(/two to 4/);
    expect(validCandidates([kitten, kitten])).toMatch(/once/);
    expect(validCandidates([kitten, piper])).toBeNull();
  });

  it("averages each language's ratings per voice, best first", () => {
    const ratings: Rating[] = [
      { ...kitten, language: "pi", score: 4 },
      { ...kitten, language: "pi", score: 5 },
      { ...piper, language: "pi", score: 3 },
      { ...piper, language: "hi", score: 2 },
    ];
    expect(summary(ratings)).toEqual([
      { ...piper, language: "hi", count: 1, mean: 2 },
      { ...kitten, language: "pi", count: 2, mean: 4.5 },
      { ...piper, language: "pi", count: 1, mean: 3 },
    ]);
  });
});
