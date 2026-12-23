import { describe, expect, it } from "vitest";
import { Graphics, decodePicture } from "./Graphics";
import { Wad, writeWad } from "./Wad";

/** A picture: one column per array, each a list of [top, indices]. */
function picture(width: number, height: number, columns: [number, number[]][][], left = 0, top = 0): Uint8Array {
  const bodies = columns.map((posts) => [...posts.flatMap(([y, px]) => [y, px.length, 0, ...px, 0]), 0xff]);
  const header = 8 + width * 4;
  const out = new Uint8Array(header + bodies.reduce((n, b) => n + b.length, 0));
  const view = new DataView(out.buffer);
  view.setUint16(0, width, true); view.setUint16(2, height, true); view.setInt16(4, left, true); view.setInt16(6, top, true);
  let at = header;
  bodies.forEach((body, x) => { view.setUint32(8 + x * 4, at, true); out.set(body, at); at += body.length; });
  return out;
}

const name8 = (s: string) => { const b = new Uint8Array(8); b.set(new TextEncoder().encode(s)); return b; };

function playpal(): Uint8Array {
  const p = new Uint8Array(768);
  for (let i = 0; i < 256; i++) p.set([i, 255 - i, 7], i * 3);
  return p;
}

function textureLumps(): [string, Uint8Array][] {
  const pnames = new Uint8Array(4 + 8);
  new DataView(pnames.buffer).setInt32(0, 1, true);
  pnames.set(name8("PATCH1"), 4);
  const tex = new Uint8Array(4 + 4 + 22 + 10);
  const v = new DataView(tex.buffer);
  v.setInt32(0, 1, true); v.setInt32(4, 8, true);
  tex.set(name8("WALL"), 8);
  v.setInt16(8 + 12, 4, true); v.setInt16(8 + 14, 2, true); v.setInt16(8 + 20, 1, true);
  v.setInt16(8 + 22, 2, true); v.setInt16(8 + 24, 0, true); v.setInt16(8 + 26, 0, true); // PATCH1 at (2, 0)
  return [["PNAMES", pnames], ["TEXTURE1", tex]];
}

describe("decodePicture", () => {
  it("reads posts into rows, with gaps see-through", () => {
    const pic = decodePicture(new DataView(picture(2, 3, [[[0, [5]], [2, [6]]], [[1, [7, 8]]]], 1, 3).buffer));
    expect([pic.width, pic.height, pic.left, pic.top]).toEqual([2, 3, 1, 3]);
    expect([...pic.pixels]).toEqual([5, -1, -1, 7, 6, 8]);
  });

  it("reads tall patches: a post starting at or above the last one counts from it", () => {
    const pic = decodePicture(new DataView(picture(1, 400, [[[200, [1]], [100, [2]]]]).buffer));
    expect(pic.pixels[200]).toBe(1);
    expect(pic.pixels[300]).toBe(2); // 200 + 100
    expect(pic.pixels[100]).toBe(-1);
  });
});

describe("Graphics", () => {
  const base = Wad.parse(writeWad("IWAD", [
    ["PLAYPAL", playpal()], ...textureLumps(),
    ["P_START", new Uint8Array()], ["PATCH1", picture(2, 2, [[[0, [10, 11]]], [[1, [12]]]])], ["P_END", new Uint8Array()],
    ["F_START", new Uint8Array()], ["FLAT1", new Uint8Array(4096).fill(3)], ["F_END", new Uint8Array()],
  ]));

  it("composes wall textures from patches, in the palette's colours", () => {
    const g = new Graphics([base]);
    const wall = g.texture("WALL")!;
    expect([wall.width, wall.height]).toEqual([4, 2]);
    expect([...wall.rgba.slice(8, 12)]).toEqual([10, 245, 7, 255]); // (2, 0)
    expect([...wall.rgba.slice(0, 4)]).toEqual([0, 0, 0, 0]); // no patch there
    expect(wall.rgba[(1 * 4 + 3) * 4 + 3]).toBe(255); // (3, 1)
    expect(g.texture("NOPE")).toBeNull();
  });

  it("reads flats, and lets later WADs replace things", () => {
    const pwad = Wad.parse(writeWad("PWAD", [["FF_START", new Uint8Array()], ["FLAT1", new Uint8Array(4096).fill(9)], ["FF_END", new Uint8Array()]]));
    expect(new Graphics([base]).flat("FLAT1")!.rgba[0]).toBe(3);
    expect(new Graphics([base, pwad]).flat("FLAT1")!.rgba[0]).toBe(9);
  });
});
