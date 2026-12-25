// Pali's colours (plans/2026-12-24-pali-first-pass.md, "Palettes"), and the
// texture atlas every Pali model is painted from: one gradient swatch per
// colour, lighter at the top, as Kenney's colormaps are. Models point their
// UVs into it (uvFor), so recolouring is choosing another swatch.

export const ATLAS = { size: 512, columns: 32, rows: 8, swatchWidth: 16, swatchHeight: 64 } as const;

/** Every colour, by name, in atlas order. */
export const COLOURS = {
  // The village: clay, straw, sal wood, indigo, ochre, whitewash.
  clay: "#B5643C", "clay-dark": "#8C4A2C", straw: "#D9B65D", "straw-dark": "#B08C3E", sal: "#6B4A2B", "sal-light": "#8E6A43",
  indigo: "#2E3A6E", ochre: "#C8892E", whitewash: "#EFE8DA", mud: "#A0785A", thatch: "#C9A24E",
  // The monastery: terracotta, gold, stone grey, plaster, timber; robes.
  terracotta: "#BA5626", "monastery-gold": "#D0A45A", stone: "#8A8478", "stone-light": "#ABA597", plaster: "#F7F0E1", timber: "#3D3D3D",
  saffron: "#D9822B", "saffron-light": "#E8A04A", "robe-brown": "#9C5A2A", brick: "#A8472A",
  // The meditation centre: white, blues, gold sparingly.
  white: "#FFFFFF", "deep-blue": "#002299", "mid-blue": "#4A6FD1", "pale-blue": "#BFD4F2", cream: "#FFF7C9", gold: "#EFC72A",
  concrete: "#C9C6BC", steel: "#B8BCC2", "steel-dark": "#6F757C", glass: "#9FC3D6",
  // Nature: grass, leaves, earth, paths, water, hills.
  grass: "#7FA650", "grass-dark": "#5E8A3C", leaf: "#3F6B35", "leaf-light": "#5C8E45", pine: "#2F5A3A", earth: "#A77B4F",
  path: "#CDB088", water: "#3F7FA6", meadow: "#6E9E4A", rock: "#8C8577", "rock-dark": "#6B655A", bark: "#5A3E26",
  rice: "#9DBF5A", flower: "#E8A33A", "flower-pink": "#D9607A", fire: "#E8742A", flame: "#F6C344",
  // People: skin tones, hair, cloth.
  "skin-1": "#C68A5E", "skin-2": "#A86B45", "skin-3": "#8D5A3B", "skin-4": "#6E4630", "skin-5": "#D9A27A",
  hair: "#231D1A", "hair-brown": "#4A3224", "hair-grey": "#BDB7AE", eye: "#1B1B1F", "eye-white": "#F2F0EA",
  "cloth-red": "#A8323A", "cloth-rose": "#B84A62", "cloth-green": "#4F7F3A", "cloth-sky": "#5B8FC9", "cloth-mustard": "#C9A227",
  "cloth-maroon": "#6E2430", "cloth-teal": "#2E7D7A", "cloth-grey": "#7C7F86", "cloth-khaki": "#8F8462", "cloth-cream": "#EDE3CC",
  leather: "#6A4428", "sandal": "#7A5232",
  // Animals.
  goat: "#E9E2D3", "goat-brown": "#7A5A3E", cow: "#F1ECE2", "cow-grey": "#B9B2A6", horn: "#D8CBB0", dog: "#B07A45", crow: "#2A2A30", "crow-grey": "#5C5F66", beak: "#3A3530",
  // Flags (prayer flags: blue, white, red, green, yellow) and the jeep.
  "flag-blue": "#2E62C9", "flag-red": "#C93A2E", "flag-green": "#3E9E4A", "flag-yellow": "#E8C430", jeep: "#4E6B4A", tyre: "#26262A",
  // Added later: new colours go at the end, so no model's swatch moves.
  "goat-black": "#2F2A27", "dog-light": "#D9B27C", nose: "#3A2A26", pink: "#D98C8C",
} as const satisfies Record<string, string>;

export type Colour = keyof typeof COLOURS;

const ORDER = Object.keys(COLOURS) as Colour[];

export function swatch(name: string): { column: number; row: number } {
  const i = ORDER.indexOf(name as Colour);
  if (i < 0) throw new Error(`no colour ${name}`);
  return { column: i % ATLAS.columns, row: Math.floor(i / ATLAS.columns) };
}

const INSET = 4; // px kept clear of a swatch's top and bottom, so filtering never bleeds into the next row

/** The UV of a colour, t of the way down its gradient (0: the lightest, at the top; 1: the darkest). */
export function uvFor(name: string, t: number): [number, number] {
  const { column, row } = swatch(name);
  const x = column * ATLAS.swatchWidth + ATLAS.swatchWidth / 2;
  const span = ATLAS.swatchHeight - 2 * INSET;
  const y = row * ATLAS.swatchHeight + INSET + Math.min(1, Math.max(0, t)) * span;
  return [x / ATLAS.size, y / ATLAS.size];
}

/** The UV within a colour's swatch at fractions fx, fy across and down it (for remapping Kenney's swatches). */
export function uvWithin(name: string, fx: number, fy: number): [number, number] {
  const { column, row } = swatch(name);
  const x = column * ATLAS.swatchWidth + 1 + Math.min(1, Math.max(0, fx)) * (ATLAS.swatchWidth - 2);
  const y = row * ATLAS.swatchHeight + INSET + Math.min(1, Math.max(0, fy)) * (ATLAS.swatchHeight - 2 * INSET);
  return [x / ATLAS.size, y / ATLAS.size];
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

const LIGHTER = 0.12; // the top of a swatch: this much towards white
const DARKER = 0.2; // the bottom: this much towards black

/** The atlas as RGBA bytes (row by row, top first); unused swatches are black. */
export function atlasPixels(): Uint8Array {
  const out = new Uint8Array(ATLAS.size * ATLAS.size * 4);
  for (let y = 0; y < ATLAS.size; y++) {
    const row = Math.floor(y / ATLAS.swatchHeight);
    const t = (y % ATLAS.swatchHeight) / (ATLAS.swatchHeight - 1);
    for (let x = 0; x < ATLAS.size; x++) {
      const name = ORDER[row * ATLAS.columns + Math.floor(x / ATLAS.swatchWidth)];
      const [r, g, b] = name ? rgb(COLOURS[name]) : [0, 0, 0];
      const shade = (c: number) => Math.round(t < 0.5 ? c + (255 - c) * LIGHTER * (1 - 2 * t) : c * (1 - DARKER * (2 * t - 1)));
      out.set([shade(r), shade(g), shade(b), 255], (y * ATLAS.size + x) * 4);
    }
  }
  return out;
}
