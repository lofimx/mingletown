import { describe, expect, it } from "vitest";
import { Roster } from "./Roster";

const alice = { username: "Alice", character: "character-female-a", x: 1, z: 1, facing: 0 };
const bob = { username: "bob", character: "character-male-a", x: 2, z: 2, facing: 0 };

describe("Roster", () => {
  it("is immutable", () => {
    const empty = Roster.empty();
    const one = empty.with(alice);
    expect(empty.size).toBe(0);
    expect(one.size).toBe(1);
  });

  it("matches names case-insensitively", () => {
    const r = Roster.of([alice]);
    expect(r.has("ALICE")).toBe(true);
    expect(r.without("alice").size).toBe(0);
  });

  it("replaces a player who joins again", () => {
    expect(Roster.of([alice, { ...alice, x: 9 }]).get("alice")?.x).toBe(9);
  });

  it("moves known players and ignores unknown ones", () => {
    const r = Roster.of([alice]).moved("alice", 3, 4, 1).moved("nobody", 0, 0, 0);
    expect(r.get("alice")).toMatchObject({ x: 3, z: 4, facing: 1 });
    expect(r.size).toBe(1);
  });

  it("lists players sorted by name", () => {
    expect(Roster.of([bob, alice]).players().map((p) => p.username)).toEqual(["Alice", "bob"]);
  });

  it("lists who joined and who left between two rosters", () => {
    const carol = { ...bob, username: "Carol" };
    expect(Roster.of([alice, bob]).changesTo(Roster.of([alice, carol]))).toEqual({ joined: ["Carol"], left: ["bob"] });
    expect(Roster.of([alice]).changesTo(Roster.of([alice]).moved("alice", 5, 5, 0))).toEqual({ joined: [], left: [] });
  });
});
