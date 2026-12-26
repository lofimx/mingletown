import { describe, expect, it } from "vitest";
import { parseLibrary, parseRecited, parseWall, recitedWords } from "./Library";

describe("the bookshops", () => {
  it("say how a reading went, in words", () => {
    const read = (r: object) => recitedWords(parseRecited(r));
    expect(read({ accuracy: 92, drama: 4, won: true })).toBe("Accuracy: 92%. Drama: 4 out of 5, a real performance. The crowd loves it!");
    expect(read({ accuracy: 92, drama: 1, won: false })).toContain("act it");
    expect(read({ accuracy: 40, drama: null, won: false })).toBe("Accuracy: 40%. Not quite: try again, and take your time over each word.");
  });

  it("have nothing where a map has nothing to read", () => {
    expect(parseLibrary(undefined)).toEqual({ passages: [], story: null });
    expect(parseWall(null)).toEqual({ drawings: [], admin: false });
  });
});
