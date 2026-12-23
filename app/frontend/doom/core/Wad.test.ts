import { describe, expect, it } from "vitest";
import { Wad, writeWad } from "./Wad";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("Wad", () => {
  it("reads lumps in order; the last of a name wins", () => {
    const wad = Wad.parse(writeWad("PWAD", [["A", bytes(1)], ["B", bytes(2, 3)], ["A", bytes(4)]]));
    expect(wad.kind).toBe("PWAD");
    expect(wad.lumps.map((l) => l.name)).toEqual(["A", "B", "A"]);
    expect(wad.lump("A")?.getUint8(0)).toBe(4);
    expect(wad.lump("C")).toBeUndefined();
  });

  it("finds sections between single- or double-letter markers", () => {
    const wad = Wad.parse(writeWad("PWAD", [
      ["S_START", bytes()], ["PLAYA1", bytes(1)], ["S_END", bytes()],
      ["SS_START", bytes()], ["OSGNA0", bytes(2)], ["SS_END", bytes()], ["OUTSIDE", bytes(3)],
    ]));
    expect(wad.section("S").map((l) => l.name)).toEqual(["PLAYA1", "OSGNA0"]);
    expect(wad.section("F")).toEqual([]);
  });

  it("reads a map's lumps after its marker, stopping at the next non-map lump", () => {
    const wad = Wad.parse(writeWad("PWAD", [["MAP01", bytes()], ["THINGS", bytes(1)], ["LINEDEFS", bytes(2)], ["MAP02", bytes()], ["THINGS", bytes(3)]]));
    expect([...wad.map("MAP01").keys()]).toEqual(["THINGS", "LINEDEFS"]);
    expect(wad.map("MAP02").get("THINGS")?.getUint8(0)).toBe(3);
    expect(() => wad.map("MAP03")).toThrow("no map MAP03");
  });

  it("refuses files that aren't WADs, or whose lumps run past the end", () => {
    expect(() => Wad.parse(new TextEncoder().encode("hello, world!").buffer)).toThrow("isn't a WAD");
    const broken = new Uint8Array(writeWad("PWAD", [["A", bytes(1, 2, 3)]]));
    new DataView(broken.buffer).setInt32(12 + 3 + 4, 99, true); // A's size
    expect(() => Wad.parse(broken.buffer)).toThrow("past the end");
  });
});
