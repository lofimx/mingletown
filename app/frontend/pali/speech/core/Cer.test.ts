import { describe, expect, it } from "vitest";
import { cer, comparable } from "./Cer";

describe("cer", () => {
  it("is zero for the same words, whatever the case and punctuation", () => {
    expect(cer("Buddhaṃ saraṇaṃ gacchāmi.", "buddhaṃ, saraṇaṃ gacchāmi")).toEqual({ errors: 0, length: 24, rate: 0 });
    expect(comparable("namo।  tassa॥")).toBe("namo tassa");
  });

  it("counts substitutions, insertions and deletions per character of the expected text", () => {
    expect(cer("dhammaṃ", "dhamma")).toEqual({ errors: 1, length: 7, rate: 1 / 7 });
    expect(cer("pāḷi", "pali").errors).toBe(2); // ā and ḷ are letters of their own
  });

  it("handles empty texts", () => {
    expect(cer("", "").rate).toBe(0);
    expect(cer("", "x").rate).toBe(1);
    expect(cer("abc", "").rate).toBe(1);
  });
});
