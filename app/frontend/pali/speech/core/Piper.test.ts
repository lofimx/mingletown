import { describe, expect, it } from "vitest";
import { piperIds } from "./Piper";

const map = { _: [0], "^": [1], $: [2], k: [23], a: [14], "ː": [122], "̃": [141] };

describe("piperIds", () => {
  it("pads every phoneme, between the start and end marks", () => {
    expect(piperIds("kaː", map)).toEqual({ ids: [1, 0, 23, 0, 14, 0, 122, 0, 2], dropped: [] });
  });

  it("decomposes nasal vowels and reports what the voice lacks", () => {
    expect(piperIds("ãɭ", map)).toEqual({ ids: [1, 0, 14, 0, 141, 0, 2], dropped: ["ɭ"] });
  });
});
