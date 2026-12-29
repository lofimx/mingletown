import { describe, expect, it } from "vitest";
import { byPlace, parseJournal, stepWords, type QuestEntry } from "./Journal";

const word = (text: string) => ({ text, lemma: text, gloss: "x", grammar: "n." });

describe("the journal", () => {
  it("reads quests, marks, what's next and who's come along, leaving out what it doesn't know", () => {
    const journal = parseJournal({
      quests: [{ id: "a", state: "current", place: "Insomnia", name: "The lost bunny", title: [word("Le")], progress: [1, 3], next: { people: [{ id: "n", name: "N" }], things: [], hint: "Look.", words: null } }, { id: "b", state: "odd" }],
      marks: { p: "next", q: "read", r: "?", s: "wait", t: "toString" },
      up: { people: [], things: [], hint: "Talk to P.", words: [word("Parle")] },
      escorts: [{ state: "following", map: "m", era: "dream", rot: 0, model: "characters/npc/n", usable: { npc: "n", name: "N", x: 1, z: 2 } }, { state: "gone" }],
    });
    expect(journal.quests.map((q) => [q.id, q.progress, q.next?.people[0].id])).toEqual([["a", [1, 3], "n"]]);
    expect(journal.marks).toEqual({ p: "next", q: "read", s: "wait" });
    expect(journal.up?.words[0].text).toBe("Parle");
    expect(journal.escorts.map((e) => e.usable.npc)).toEqual(["n"]);
    expect(parseJournal(null)).toEqual({ quests: [], marks: {}, up: null, cards: {}, escorts: [] });
  });

  it("lists what's going on first, by place", () => {
    const quest = (id: string, state: QuestEntry["state"], place: string) => ({ id, state, place }) as QuestEntry;
    const places = byPlace([quest("a", "unknown", "France"), quest("b", "done", "Insomnia"), quest("c", "current", "Insomnia"), quest("d", "done", "France")]);
    expect(places.map(([place, quests]) => [place, quests.map((q) => q.id)])).toEqual([["France", ["d", "a"]], ["Insomnia", ["c", "b"]]]);
  });

  it("says a step is done, and what's next", () => {
    expect(stepWords([1, 3], { people: [], things: [], hint: "Look behind the flowers.", words: [] })).toBe("Step 1 of 3 done! Next: Look behind the flowers.");
    expect(stepWords([1, 2], null)).toBe("Step 1 of 2 done!");
  });
});
