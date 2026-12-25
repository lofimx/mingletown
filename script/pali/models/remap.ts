// Repainting Kenney's models from Pali's atlas (pure). Kenney's colormaps are
// all a 16 × 4 grid of 32 × 128 px gradient swatches; Pali's atlas has the
// same shape of swatch, smaller. A vertex keeps its place within its swatch
// and moves to the swatch of the colour chosen for it, so gradients survive.
import { uvWithin, type Colour } from "./palette.ts";

export const KENNEY = { columns: 16, rows: 4 } as const;

/** The Kenney swatch a UV lies in, as "c<column>r<row>" (the names used in the recolour tables). */
export function kenneySwatch(u: number, v: number): string {
  const column = Math.min(KENNEY.columns - 1, Math.max(0, Math.floor(u * KENNEY.columns)));
  const row = Math.min(KENNEY.rows - 1, Math.max(0, Math.floor(v * KENNEY.rows)));
  return `c${column}r${row}`;
}

/** What a vertex is, for choosing its colour: its swatch, the bone that moves it most (characters), where it is. */
export interface Vertex {
  readonly swatch: string;
  readonly bone: string | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type Painter = (v: Vertex) => Colour;

export interface Skin {
  readonly joints: ArrayLike<number>;
  readonly weights: ArrayLike<number>;
  readonly names: readonly string[];
}

/** New UVs into Pali's atlas for a primitive's UVs (2 per vertex), positions (3 per vertex) and, for characters, its skin. */
export function remapUvs(uvs: ArrayLike<number>, positions: ArrayLike<number>, paint: Painter, skin?: Skin, bone?: string): Float32Array<ArrayBuffer> {
  const out = new Float32Array(uvs.length);
  for (let i = 0; i < uvs.length / 2; i++) {
    const u = uvs[i * 2], v = uvs[i * 2 + 1];
    const swatch = kenneySwatch(u, v);
    const column = Number(swatch.slice(1, swatch.indexOf("r"))), row = Number(swatch.slice(swatch.indexOf("r") + 1));
    const colour = paint({ swatch, bone: skin ? dominant(skin, i) : bone ?? null, x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] });
    out.set(uvWithin(colour, u * KENNEY.columns - column, v * KENNEY.rows - row), i * 2);
  }
  return out;
}

function dominant(skin: Skin, i: number): string {
  let best = 0;
  for (let k = 1; k < 4; k++) if (skin.weights[i * 4 + k] > skin.weights[i * 4 + best]) best = k;
  return skin.names[skin.joints[i * 4 + best]];
}

/** A painter from a table of swatch → colour, for props; a swatch missing from the table is a mistake. */
export function byTable(table: Readonly<Record<string, Colour>>, what: string): Painter {
  return ({ swatch }) => {
    const colour = table[swatch];
    if (!colour) throw new Error(`${what}: no colour for Kenney swatch ${swatch}`);
    return colour;
  };
}
