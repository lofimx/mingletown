import { nameAt, type Wad } from "./Wad";

/** An image in RGBA bytes (row-major, top row first). */
export interface Image {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

/** A picture's palette indices (-1 where see-through) and offsets (Doom's picture format). */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly pixels: Int16Array;
}

/** PLAYPAL's first palette: [r, g, b] × 256. */
export function palette(playpal: DataView): Uint8Array {
  return new Uint8Array(playpal.buffer, playpal.byteOffset, 768).slice();
}

/** Decodes a picture: columns of posts, with the "tall patch" convention (a post whose top isn't below the last counts from it). */
export function decodePicture(data: DataView): Picture {
  const width = data.getUint16(0, true);
  const height = data.getUint16(2, true);
  const left = data.getInt16(4, true);
  const top = data.getInt16(6, true);
  if (width === 0 || height === 0 || 8 + width * 4 > data.byteLength) throw new Error("Not a picture.");
  const pixels = new Int16Array(width * height).fill(-1);
  for (let x = 0; x < width; x++) {
    let at = data.getUint32(8 + x * 4, true);
    let lastTop = -1;
    while (at < data.byteLength) {
      const rowStart = data.getUint8(at);
      if (rowStart === 0xff) break;
      const y0 = rowStart <= lastTop ? lastTop + rowStart : rowStart;
      lastTop = y0;
      const length = data.getUint8(at + 1);
      for (let i = 0; i < length && at + 3 + i < data.byteLength; i++) {
        const y = y0 + i;
        if (y < height) pixels[y * width + x] = data.getUint8(at + 3 + i);
      }
      at += length + 4;
    }
  }
  return { width, height, left, top, pixels };
}

/** A picture in colours, with +translate+ remapping indices (a character's colours). */
export function pictureImage(picture: Picture, colors: Uint8Array, translate?: ReadonlyMap<number, number>): Image {
  const rgba = new Uint8ClampedArray(picture.width * picture.height * 4);
  picture.pixels.forEach((index, i) => {
    if (index < 0) return;
    const c = (translate?.get(index) ?? index) * 3;
    rgba.set([colors[c], colors[c + 1], colors[c + 2], 255], i * 4);
  });
  return { width: picture.width, height: picture.height, rgba };
}

/** A flat (64×64 indices) in colours. */
export function flatImage(data: DataView, colors: Uint8Array): Image {
  const rgba = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const c = (i < data.byteLength ? data.getUint8(i) : 0) * 3;
    rgba.set([colors[c], colors[c + 1], colors[c + 2], 255], i * 4);
  }
  return { width: 64, height: 64, rgba };
}

/** A wall texture's recipe: patches drawn at offsets on a canvas. */
export interface TextureDef {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly patches: readonly { readonly x: number; readonly y: number; readonly patch: string }[];
}

/** TEXTURE1 or TEXTURE2's recipes, with patch numbers resolved through that WAD's PNAMES. */
export function textureDefs(texture: DataView, pnames: DataView): TextureDef[] {
  const names = Array.from({ length: pnames.getInt32(0, true) }, (_, i) => nameAt(pnames, 4 + i * 8));
  const count = texture.getInt32(0, true);
  return Array.from({ length: count }, (_, i) => {
    const at = texture.getInt32(4 + i * 4, true);
    const patchCount = texture.getInt16(at + 20, true);
    return {
      name: nameAt(texture, at),
      width: texture.getInt16(at + 12, true),
      height: texture.getInt16(at + 14, true),
      patches: Array.from({ length: patchCount }, (_, p) => {
        const pa = at + 22 + p * 10;
        return { x: texture.getInt16(pa, true), y: texture.getInt16(pa + 2, true), patch: names[texture.getInt16(pa + 4, true)] ?? "" };
      }),
    };
  });
}

/**
 * Everything drawable from a stack of WADs (pure; later WADs win): the
 * palette, wall textures (each WAD's TEXTURE1/2 with its own PNAMES; patches
 * found by name in any WAD), flats and sprites. Images are made on demand
 * and kept.
 */
export class Graphics {
  readonly colors: Uint8Array;
  private readonly textures = new Map<string, TextureDef>();
  private readonly patches = new Map<string, DataView>();
  private readonly flats = new Map<string, DataView>();
  private readonly sprites = new Map<string, DataView>();
  private readonly images = new Map<string, Image | null>();

  constructor(wads: readonly Wad[]) {
    const playpal = [...wads].reverse().map((w) => w.lump("PLAYPAL")).find((l) => l);
    if (!playpal) throw new Error("No palette (PLAYPAL) in these WADs.");
    this.colors = palette(playpal);
    for (const wad of wads) {
      // Doom finds patches by name anywhere; a WAD's own patch section wins over its other lumps.
      for (const lump of wad.lumps) this.patches.set(lump.name, lump.data);
      for (const lump of wad.section("P")) this.patches.set(lump.name, lump.data);
      for (const lump of wad.section("F")) this.flats.set(lump.name, lump.data);
      for (const lump of wad.section("S")) this.sprites.set(lump.name, lump.data);
      const pnames = wad.lump("PNAMES");
      for (const name of ["TEXTURE1", "TEXTURE2"]) {
        const lump = wad.lump(name);
        if (lump && pnames) for (const def of textureDefs(lump, pnames)) this.textures.set(def.name, def);
      }
    }
  }

  hasTexture(name: string): boolean {
    return this.textures.has(name);
  }

  texture(name: string): Image | null {
    return this.cached(`T:${name}`, () => {
      const def = this.textures.get(name);
      if (!def) return null;
      const rgba = new Uint8ClampedArray(def.width * def.height * 4);
      for (const { x, y, patch } of def.patches) {
        const data = this.patches.get(patch);
        if (!data) continue;
        const pic = decodePicture(data);
        for (let py = 0; py < pic.height; py++) {
          for (let px = 0; px < pic.width; px++) {
            const index = pic.pixels[py * pic.width + px];
            const tx = x + px;
            const ty = y + py;
            if (index < 0 || tx < 0 || ty < 0 || tx >= def.width || ty >= def.height) continue;
            rgba.set([this.colors[index * 3], this.colors[index * 3 + 1], this.colors[index * 3 + 2], 255], (ty * def.width + tx) * 4);
          }
        }
      }
      return { width: def.width, height: def.height, rgba };
    });
  }

  flat(name: string): Image | null {
    return this.cached(`F:${name}`, () => {
      const data = this.flats.get(name);
      return data ? flatImage(data, this.colors) : null;
    });
  }

  /** A sprite lump's picture (offsets included), or null. */
  spritePicture(lump: string): Picture | null {
    const data = this.sprites.get(lump);
    return data ? decodePicture(data) : null;
  }

  /** Every sprite lump name, for SpriteFrames. */
  spriteNames(): string[] {
    return [...this.sprites.keys()];
  }

  private cached(key: string, make: () => Image | null): Image | null {
    if (!this.images.has(key)) this.images.set(key, make());
    return this.images.get(key)!;
  }
}
