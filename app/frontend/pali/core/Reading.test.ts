import { describe, expect, it } from "vitest";
import { FRESH, parseCards, sameCard, tried, triedWords } from "./Reading";

const CARD = { quest: "q", step: "a", text: "le chat", language: "fr", progress: [0, 4], choices: [{ key: "chat", name: "a cat", picture: "pictures/chat.png" }] };

describe("reading a card", () => {
  it("parses the cards held up, leaving out what isn't one", () => {
    expect(parseCards({ ga_biscotte: CARD, x: { quest: 1 }, y: { ...CARD, language: "xx" } })).toEqual({ ga_biscotte: CARD });
    expect(parseCards(null)).toEqual({});
  });

  it("goes on once it's read, or after three tries", () => {
    expect(tried(FRESH, true)).toEqual({ tries: 1, choosing: true });
    const twice = tried(tried(FRESH, false), false);
    expect(twice.choosing).toBe(false);
    expect(triedWords(twice, false)).toMatch("read it again");
    const thrice = tried(twice, false);
    expect(thrice.choosing).toBe(true);
    expect(triedWords(thrice, false)).toMatch("Good try!");
    expect(triedWords(tried(FRESH, true), true)).toMatch("Well read!");
  });

  it("tells one card from the next", () => {
    const card = parseCards({ n: CARD }).n;
    expect(sameCard(card, { ...card })).toBe(true);
    expect(sameCard(card, { ...card, step: "b" })).toBe(false);
    expect(sameCard(null, null)).toBe(true);
  });
});
