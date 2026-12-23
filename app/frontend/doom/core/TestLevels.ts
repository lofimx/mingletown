/**
 * Small maps for tests, built in code like the server's LevelBuilder:
 * rectangles of sectors, with their lines and things. Not for production.
 */
export interface RoomSpec {
  readonly floor?: number;
  readonly ceiling?: number;
  readonly light?: number;
  readonly tag?: number;
}

const pad8 = (name: string) => {
  const out = new Uint8Array(8);
  out.set(new TextEncoder().encode(name.slice(0, 8)));
  return out;
};

/** Lumps for a map from explicit vertexes, sectors, lines (with sides) and things. */
export function mapLumps(spec: {
  vertexes: [number, number][];
  sectors: RoomSpec[];
  /** [from, to, frontSector, backSector or -1, special, flags, tag] */
  lines: [number, number, number, number, number?, number?, number?][];
  things?: [number, number, number, number][]; // x, y, angle, type
  wall?: string;
}): Map<string, DataView> {
  const v = new DataView(new ArrayBuffer(spec.vertexes.length * 4));
  spec.vertexes.forEach(([x, y], i) => { v.setInt16(i * 4, x, true); v.setInt16(i * 4 + 2, y, true); });
  const s = new Uint8Array(spec.sectors.length * 26);
  const sv = new DataView(s.buffer);
  spec.sectors.forEach((sec, i) => {
    sv.setInt16(i * 26, sec.floor ?? 0, true);
    sv.setInt16(i * 26 + 2, sec.ceiling ?? 128, true);
    s.set(pad8("FLOOR"), i * 26 + 4);
    s.set(pad8("CEIL"), i * 26 + 12);
    sv.setInt16(i * 26 + 20, sec.light ?? 160, true);
    sv.setInt16(i * 26 + 24, sec.tag ?? 0, true);
  });
  const sides: [string, string, string, number][] = [];
  const l = new DataView(new ArrayBuffer(spec.lines.length * 14));
  spec.lines.forEach(([from, to, front, back, special = 0, flags, tag = 0], i) => {
    const wall = spec.wall ?? "WALL";
    sides.push(back < 0 ? ["-", "-", wall, front] : [wall, wall, "-", front]);
    const frontSide = sides.length - 1;
    let backSide = 0xffff;
    if (back >= 0) {
      sides.push([wall, wall, "-", back]);
      backSide = sides.length - 1;
    }
    l.setUint16(i * 14, from, true);
    l.setUint16(i * 14 + 2, to, true);
    l.setUint16(i * 14 + 4, flags ?? (back < 0 ? 1 : 4), true);
    l.setUint16(i * 14 + 6, special, true);
    l.setUint16(i * 14 + 8, tag, true);
    l.setUint16(i * 14 + 10, frontSide, true);
    l.setUint16(i * 14 + 12, backSide, true);
  });
  const d = new Uint8Array(sides.length * 30);
  const dv = new DataView(d.buffer);
  sides.forEach(([upper, lower, middle, sector], i) => {
    d.set(pad8(upper), i * 30 + 4);
    d.set(pad8(lower), i * 30 + 12);
    d.set(pad8(middle), i * 30 + 20);
    dv.setUint16(i * 30 + 28, sector, true);
  });
  const things = spec.things ?? [];
  const t = new DataView(new ArrayBuffer(things.length * 10));
  things.forEach(([x, y, angle, type], i) => {
    t.setInt16(i * 10, x, true); t.setInt16(i * 10 + 2, y, true); t.setInt16(i * 10 + 4, angle, true); t.setUint16(i * 10 + 6, type, true); t.setUint16(i * 10 + 8, 7, true);
  });
  return new Map([["THINGS", t], ["LINEDEFS", l], ["SIDEDEFS", dv], ["VERTEXES", v], ["SECTORS", sv]]);
}

/**
 * Two rooms side by side, 256×256 each, joined by a two-sided line at x=256:
 * room 0 (x 0..256) and room 1 (x 256..512, floor +rise). Front sides face in.
 */
export function twoRooms(rise = 0, special = 0, tag = 0, room1: RoomSpec = {}): Map<string, DataView> {
  return mapLumps({
    vertexes: [[0, 0], [256, 0], [512, 0], [512, 256], [256, 256], [0, 256]],
    sectors: [{}, { floor: rise, ...room1 }],
    // Walk each room clockwise (seen from above, y up) so its inside is on the right.
    lines: [
      [5, 4, 0, -1], [4, 3, 1, -1], [3, 2, 1, -1], [2, 1, 1, -1], [1, 0, 0, -1], [0, 5, 0, -1],
      [4, 1, 0, 1, special, 4, tag],
    ],
    things: [[128, 128, 0, 1]],
  });
}
