/** One lump of a WAD: a name and its bytes. */
export interface Lump {
  readonly name: string;
  readonly data: DataView;
}

const decoder = new TextDecoder("latin1");

/** An 8-byte, NUL-padded lump or texture name, upper-cased as Doom compares them. */
export function nameAt(view: DataView, offset: number): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, 8);
  const end = bytes.indexOf(0);
  return decoder.decode(end < 0 ? bytes : bytes.subarray(0, end)).toUpperCase();
}

/** Lumps that make up a map in Doom's format, after its marker (MAP01, E1M1, …). */
const MAP_LUMPS = new Set(["THINGS", "LINEDEFS", "SIDEDEFS", "VERTEXES", "SEGS", "SSECTORS", "NODES", "SECTORS", "REJECT", "BLOCKMAP", "BEHAVIOR"]);

/**
 * A WAD file (pure): its lumps in order. Later lumps with the same name win,
 * as in Doom. Sections (sprites, patches, flats) sit between markers, which
 * come in single-letter (S_START) and double-letter (SS_START) forms.
 */
export class Wad {
  private constructor(readonly kind: string, readonly lumps: readonly Lump[]) {}

  static parse(buffer: ArrayBuffer): Wad {
    const view = new DataView(buffer);
    if (buffer.byteLength < 12) throw new Error("This isn't a WAD file.");
    const kind = decoder.decode(new Uint8Array(buffer, 0, 4));
    if (kind !== "IWAD" && kind !== "PWAD") throw new Error("This isn't a WAD file.");
    const count = view.getInt32(4, true);
    const directory = view.getInt32(8, true);
    if (count < 0 || directory < 0 || directory + count * 16 > buffer.byteLength) throw new Error("This WAD's directory is cut off.");
    const lumps: Lump[] = [];
    for (let i = 0; i < count; i++) {
      const entry = directory + i * 16;
      const offset = view.getInt32(entry, true);
      const size = view.getInt32(entry + 4, true);
      if (offset < 0 || size < 0 || offset + size > buffer.byteLength) throw new Error("A lump runs past the end of this WAD.");
      lumps.push({ name: nameAt(view, entry + 8), data: new DataView(buffer, offset, size) });
    }
    return new Wad(kind, lumps);
  }

  /** The last lump called +name+, if any. */
  lump(name: string): DataView | undefined {
    for (let i = this.lumps.length - 1; i >= 0; i--) if (this.lumps[i].name === name) return this.lumps[i].data;
    return undefined;
  }

  /** Lumps between X_START and X_END (or XX_START and XX_END), for +letter+ S, P or F; empty markers skipped. */
  section(letter: "S" | "P" | "F"): Lump[] {
    const found: Lump[] = [];
    let inside = false;
    for (const lump of this.lumps) {
      if (lump.name === `${letter}_START` || lump.name === `${letter}${letter}_START`) inside = true;
      else if (lump.name === `${letter}_END` || lump.name === `${letter}${letter}_END`) inside = false;
      else if (inside && lump.data.byteLength > 0) found.push(lump);
    }
    return found;
  }

  /** A map's lumps by name (THINGS, LINEDEFS, …), from its marker. */
  map(marker: string): ReadonlyMap<string, DataView> {
    let at = -1;
    this.lumps.forEach((l, i) => { if (l.name === marker) at = i; });
    if (at < 0) throw new Error(`This WAD has no map ${marker}.`);
    const lumps = new Map<string, DataView>();
    for (const lump of this.lumps.slice(at + 1)) {
      if (!MAP_LUMPS.has(lump.name) || lumps.has(lump.name)) break;
      lumps.set(lump.name, lump.data);
    }
    return lumps;
  }
}

/** A WAD's bytes from [name, bytes] pairs (for tests and tools). */
export function writeWad(kind: "IWAD" | "PWAD", lumps: readonly [string, Uint8Array][]): ArrayBuffer {
  const body = lumps.reduce((n, [, d]) => n + d.byteLength, 0);
  const out = new Uint8Array(12 + body + lumps.length * 16);
  const view = new DataView(out.buffer);
  out.set(new TextEncoder().encode(kind), 0);
  view.setInt32(4, lumps.length, true);
  view.setInt32(8, 12 + body, true);
  let offset = 12;
  lumps.forEach(([name, data], i) => {
    out.set(data, offset);
    const entry = 12 + body + i * 16;
    view.setInt32(entry, offset, true);
    view.setInt32(entry + 4, data.byteLength, true);
    out.set(new TextEncoder().encode(name.slice(0, 8)), entry + 8);
    offset += data.byteLength;
  });
  return out.buffer;
}
