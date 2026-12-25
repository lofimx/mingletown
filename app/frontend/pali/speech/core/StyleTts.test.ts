import { describe, expect, it } from "vitest";
import { chunks, joined, kittenSpec, kokoroSpec, styleVector, tokens, trimmed } from "./StyleTts";

const vocab: Record<string, number> = { $: 0, " ": 16, ",": 3, ".": 4, a: 43, "ː": 158, k: 53, m: 55, "̃": 200, l: 54, h: 50, "ə": 83, "ʰ": 162 };

describe("StyleTts", () => {
  it("frames Kitten's tokens as its own inference does: [0] + ids + [10, 0]", () => {
    expect(tokens("kaːm.", kittenSpec(vocab))).toEqual({ ids: [0, 53, 43, 158, 55, 4, 10, 0], dropped: [] });
    expect(kittenSpec(vocab).styleRow(5)).toBe(7); // the token count less one
  });

  it("frames Kokoro's as [0] + ids + [0], its style row the phoneme count", () => {
    expect(tokens("kaː", kokoroSpec(vocab)).ids).toEqual([0, 53, 43, 158, 0]);
    expect(kokoroSpec(vocab).styleRow(3)).toBe(3);
    expect(kokoroSpec(vocab).styleRow(900)).toBe(509);
  });

  it("decomposes nasal vowels (the vocab has the tilde, not ã) and folds ɭ to l", () => {
    expect(tokens("hãː ɭ", kittenSpec(vocab)).ids).toEqual([0, 50, 43, 200, 158, 16, 54, 10, 0]);
  });

  it("drops symbols the model can't say, and says which", () => {
    expect(tokens("kʰɽə", kittenSpec(vocab))).toEqual({ ids: [0, 53, 162, 83, 10, 0], dropped: ["ɽ"] });
  });

  it("picks a voice pack's row, clamped to the pack", () => {
    const pack = Float32Array.from({ length: 6 }, (_, i) => i);
    expect([...styleVector(pack, 2, 1)]).toEqual([2, 3]);
    expect([...styleVector(pack, 2, 99)]).toEqual([4, 5]);
  });

  it("splits long text at sentence ends, then at spaces", () => {
    expect(chunks("aa bb. cc dd! ee", 100)).toEqual(["aa bb.", "cc dd!", "ee"]);
    expect(chunks("aaa bbb ccc", 7)).toEqual(["aaa bbb", "ccc"]);
    expect(chunks("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("trims a chunk as Kitten does: the end token's frames, and the start pause after the first chunk", () => {
    const wav = Float32Array.from({ length: 1000 }, () => 0.5); // 10 frames of 100 samples
    expect(trimmed(wav, [3, 4, 3], true).length).toBe(800); // keeps the start, cuts (3 - 1) end frames
    expect(trimmed(wav, [3, 4, 3], false).length).toBe(600);
    const out = trimmed(wav, [3, 4, 3], true);
    expect(out[0]).toBe(0); // faded in
    expect(out[400]).toBe(0.5);
  });

  it("joins chunks with silence between them", () => {
    expect([...joined([Float32Array.from([1]), Float32Array.from([2])], 2)]).toEqual([1, 0, 0, 2]);
  });
});
