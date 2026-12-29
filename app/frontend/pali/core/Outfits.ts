/** What someone made at the castle's sewing table (Pali::Outfit): pieces of ours, in colours of ours. */
export interface Worn {
  readonly piece: Piece;
  readonly colour: keyof typeof COLOURS;
  readonly sparkle?: keyof typeof SPARKLES;
}

export interface Outfit {
  readonly head?: Worn;
  readonly back?: Worn;
}

/** Each piece: where it's worn, and how to ask for it (with its article). */
export const PIECES = {
  chapeau: { on: "head", says: "un chapeau", english: "a witch's hat" },
  fleurs: { on: "head", says: "une couronne de fleurs", english: "a crown of flowers" },
  "couronne-or": { on: "head", says: "un diadème", english: "a tiara" },
  cape: { on: "back", says: "une cape", english: "a cape" },
  ailes: { on: "back", says: "des ailes", english: "wings" },
} as const;
export type Piece = keyof typeof PIECES;

export const COLOURS = {
  violet: { hex: "#7a4bb5", english: "purple" }, vert: { hex: "#4f9d45", english: "green" }, rouge: { hex: "#c9302c", english: "red" }, bleu: { hex: "#2f6fc4", english: "blue" },
  jaune: { hex: "#f2c21a", english: "yellow" }, rose: { hex: "#ee7fb0", english: "pink" }, orange: { hex: "#ee7d22", english: "orange" }, noir: { hex: "#2b2730", english: "black" },
  blanc: { hex: "#f6f2ea", english: "white" }, or: { hex: "#d9a21b", english: "gold" },
} as const;

export const SPARKLES = {
  etoiles: { says: "avec des étoiles", english: "with stars" }, lunes: { says: "avec des lunes", english: "with moons" }, paillettes: { says: "avec des paillettes", english: "with glitter" },
} as const;

const own = (table: object, key: unknown): boolean => typeof key === "string" && Object.hasOwn(table, key);

function worn(json: unknown, on: "head" | "back"): Worn | undefined {
  const { piece, colour, sparkle } = (json ?? {}) as Record<string, unknown>;
  if (!own(PIECES, piece) || !own(COLOURS, colour) || PIECES[piece as Piece].on !== on) return undefined;
  return { piece: piece as Piece, colour: colour as Worn["colour"], ...(own(SPARKLES, sparkle) ? { sparkle: sparkle as Worn["sparkle"] } : {}) };
}

/** An outfit as it was sent; anything we don't know is left off. */
export function parseOutfit(json: unknown): Outfit {
  const { head, back } = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  const [h, b] = [worn(head, "head"), worn(back, "back")];
  return { ...(h ? { head: h } : {}), ...(b ? { back: b } : {}) };
}

/** What one is wearing, in English, for the notes and screen readers. */
export function outfitWords({ head, back }: Outfit): string {
  const each = [head, back].flatMap((w) => (w ? [`${PIECES[w.piece].english} in ${COLOURS[w.colour].english}${w.sparkle ? ` ${SPARKLES[w.sparkle].english}` : ""}`] : []));
  return each.length > 0 ? `You're wearing ${each.join(" and ")}.` : "You're in your own clothes again.";
}
