// Pali's characters on Kenney's rig (pure): which part of each Kenney body
// every swatch paints (its "role"), and each character's clothes as colours
// for those roles, plus rigid extras hung from the rig (a robe's drape, a
// turban, an alms bowl, an apron). Players have an outfit for each era.
import { box, dome, lathe, move, turnZ, type Part } from "./geometry.ts";
import type { Colour } from "./palette.ts";
import type { Painter, Vertex } from "./remap.ts";

export type Role =
  | "skin" | "hair" | "eyes" | "glasses" | "mouth" | "beard"
  | "top" | "bottom" | "shoes" | "soles" | "belt" | "accent" | "cap" | "collar";

/** Swatch → role, for one Kenney body; "c7r3@leg" applies only to vertices moved by a leg (head, torso, arm, leg). */
export type Roles = Readonly<Record<string, Role>>;

const BASES = {
  "male-a": { c15r3: "soles", "c15r3@head": "glasses", c1r1: "bottom", c1r2: "belt", c1r3: "shoes", c2r2: "skin", c3r2: "skin", c5r3: "glasses", c7r3: "hair", c9r2: "top" },
  "male-b": { c15r2: "top", c1r1: "bottom", c1r2: "shoes", "c1r2@head": "skin", "c1r2@torso": "skin", c3r2: "beard", c4r2: "skin", c5r2: "skin", c7r3: "eyes" },
  "male-c": { c1r1: "top", "c1r1@head": "cap", c1r2: "skin", c1r3: "accent", c3r3: "soles", c5r2: "skin", c7r3: "bottom", "c7r3@head": "hair", "c7r3@torso": "belt", "c7r3@arm": "accent" },
  "male-d": { c15r2: "accent", c15r3: "collar", c1r2: "hair", c5r2: "skin", c7r3: "top", "c7r3@leg": "bottom", "c7r3@head": "eyes" },
  "female-b": { c15r3: "soles", c1r2: "hair", c1r3: "top", "c1r3@head": "accent", c4r2: "skin", c5r1: "bottom", c5r2: "skin", c7r3: "shoes", "c7r3@head": "eyes" },
  "female-c": { c0r2: "skin", c15r2: "accent", c15r3: "soles", c1r1: "top", c1r2: "skin", c3r3: "bottom", "c3r3@head": "hair", c5r2: "soles", c7r3: "eyes" },
  "female-d": { c15r3: "collar", c1r2: "hair", c3r3: "top", "c3r3@leg": "bottom", c5r2: "skin", c7r3: "shoes", "c7r3@head": "eyes" },
  "female-e": { c15r3: "top", "c15r3@leg": "bottom", c1r1: "accent", c1r2: "belt", c5r2: "skin", c5r3: "bottom", c7r3: "shoes", "c7r3@head": "hair" },
} as const satisfies Record<string, Roles>;

export type Base = keyof typeof BASES;

/** Bodies whose eyes share the hair's swatch: hair on the front of the face below this height is the eyes. */
const EYES_IN_HAIR: Partial<Record<Base, { below: number; front: number }>> = { "male-a": { below: 0.535, front: 0.15 } };

/** Role → colour; "top@arm-right" applies only to the right arm (a monk's bare shoulder). */
export type Outfit = Readonly<Partial<Record<Role | `${Role}@${string}`, Colour>>>;

const FACE: Outfit = { eyes: "eye", mouth: "skin-4", soles: "leather" };

/** The bone family a vertex belongs to: head, torso, arm-left, arm-right, leg or root. */
function family(bone: string | null): string {
  if (!bone) return "root";
  return bone.startsWith("leg-") ? "leg" : bone;
}

export function painter(base: Base, outfit: Outfit, what: string): Painter {
  const roles: Roles = BASES[base];
  const eyes = EYES_IN_HAIR[base];
  return (v: Vertex) => {
    const f = family(v.bone);
    const arm = f.startsWith("arm-") ? "arm" : f;
    let role = roles[`${v.swatch}@${f}`] ?? roles[`${v.swatch}@${arm}`] ?? roles[v.swatch];
    if (!role) throw new Error(`${what}: ${base} has no role for swatch ${v.swatch}`);
    if (role === "hair" && eyes && f === "head" && v.y < eyes.below && v.z > eyes.front) role = "eyes";
    // Kenney's glasses have no place in either era: they become skin.
    const r = role === "glasses" ? "skin" : role;
    const colour = outfit[`${r}@${f}`] ?? outfit[`${r}@${arm}`] ?? outfit[r] ?? FACE[r];
    if (!colour) throw new Error(`${what}: no colour for ${role}`);
    return colour;
  };
}

// Extras, in the local space of the bone they hang from (Kenney's torso is
// about 0.3 wide and 0.17 tall from its joint; the head 0.45 wide, 0.33 tall).

const centred = (p: Part, h: number) => move(p, 0, -h / 2, 0);

/** A cloth worn over the left shoulder and under the right arm (a monk's robe, an uttarīya, a sari's end). */
function drape(colour: Colour): Part {
  return move(turnZ(centred(box(0.11, 0.36, 0.29, colour, 0.02), 0.36), 0.6), 0.005, 0.09, -0.002);
}

/** A wrapped cloth turban. */
function turban(colour: Colour): Part[] {
  return [move(box(0.47, 0.13, 0.36, colour, 0.04), 0, 0.22, 0), move(box(0.4, 0.07, 0.3, colour, 0.03), 0, 0.34, -0.01)];
}

/** A dupatta: a long scarf over both shoulders, its ends hanging down the front. */
function dupatta(colour: Colour): Part[] {
  return [
    move(box(0.33, 0.045, 0.29, colour, 0.015), 0, 0.15, -0.014),
    move(box(0.07, 0.17, 0.02, colour, 0.008), 0.09, 0.0, 0.135),
    move(box(0.07, 0.17, 0.02, colour, 0.008), -0.09, 0.0, 0.135),
  ];
}

/** An alms bowl (patta), carried before the belly. */
function almsBowl(): Part[] {
  const bowl = lathe([[0.03, 0], [0.075, 0.02], [0.09, 0.05], [0.085, 0.075]], 10, "timber");
  return [move(bowl, 0, 0.01, 0.2), move(dome(0.07, 0.035, "steel-dark", 10, 2), 0, 0.085, 0.2)];
}

/** A cook's apron: a bib on the chest and a skirt to the knees. */
function apron(colour: Colour): Part[] {
  return [move(box(0.24, 0.17, 0.02, colour, 0.005), 0, 0.0, 0.142), move(box(0.3, 0.14, 0.02, colour, 0.005), 0, -0.13, 0.15)];
}

/** A kurta's hem below the waist, so the shirt reads as long. */
function kurtaHem(colour: Colour): Part {
  return move(box(0.32, 0.08, 0.28, colour, 0.02), 0, -0.07, -0.014);
}

export interface CharacterDef {
  readonly base: Base;
  readonly outfit: Outfit;
  readonly extras?: Readonly<Record<string, readonly Part[]>>;
  readonly scale?: number;
}

const barefoot = (skin: Colour): Outfit => ({ shoes: skin, soles: skin });

/** A monk's robes: one shoulder bare, head shaved, barefoot, with his bowl. */
function monk(skin: Colour, robe: Colour, scale?: number): CharacterDef {
  return {
    base: "male-a",
    outfit: { skin, hair: skin, top: robe, "top@arm-right": skin, bottom: robe, belt: robe, ...barefoot(skin) },
    extras: { torso: [drape(robe), ...almsBowl()] },
    scale,
  };
}

/** The people of the story (app/models/pali/npcs/*.yml, by file name). */
export const NPCS: Readonly<Record<string, CharacterDef>> = {
  // Jetavana
  elder_monk: monk("skin-3", "robe-brown"),
  novice: monk("skin-5", "saffron", 0.88),
  // The village
  farmer: { base: "male-a", outfit: { skin: "skin-4", top: "cloth-cream", bottom: "cloth-cream", belt: "cloth-khaki", hair: "hair", ...barefoot("skin-4") }, extras: { head: turban("whitewash"), torso: [drape("cloth-khaki")] } },
  potter: { base: "female-d", outfit: { skin: "skin-2", top: "clay-dark", bottom: "clay-dark", collar: "cloth-mustard", hair: "hair", ...barefoot("skin-2") }, extras: { torso: [drape("cloth-mustard")] } },
  // Her sari's end drawn over her head: her hair is the cloth.
  old_woman: { base: "female-d", outfit: { skin: "skin-3", top: "cloth-cream", bottom: "cloth-cream", collar: "sal-light", hair: "cloth-cream", ...barefoot("skin-3") }, extras: { torso: [drape("sal-light")] } },
  daughter: { base: "female-b", outfit: { skin: "skin-1", top: "cloth-rose", accent: "flower", bottom: "cloth-mustard", hair: "hair", ...barefoot("skin-1") }, scale: 0.74 },
  girl: { base: "female-c", outfit: { skin: "skin-2", top: "cloth-green", accent: "flower-pink", bottom: "cloth-red", hair: "hair", soles: "skin-2" }, scale: 0.72 },
  boy: { base: "male-a", outfit: { skin: "skin-3", top: "skin-3", bottom: "cloth-cream", belt: "cloth-red", hair: "hair", ...barefoot("skin-3") }, scale: 0.7 },
  // Dhamma Sineru
  cook: { base: "female-d", outfit: { skin: "skin-5", top: "cloth-teal", bottom: "cloth-maroon", collar: "cloth-cream", hair: "hair", shoes: "sandal" }, extras: { torso: apron("cloth-cream") } },
  driver: { base: "male-c", outfit: { skin: "skin-5", top: "cloth-maroon", cap: "cloth-khaki", accent: "steel", bottom: "indigo", belt: "leather", hair: "hair", soles: "tyre" } },
  manager: { base: "male-d", outfit: { skin: "skin-5", top: "cloth-grey", "top@leg": "cloth-grey", collar: "white", accent: "white", bottom: "steel-dark", hair: "hair" } },
};

/** What a player character looks like: a body, skin and two cloth colours; the era chooses the clothes. */
export interface PlayerLook {
  readonly name: string;
  readonly base: Base;
  readonly skin: Colour;
  readonly hair: Colour;
  readonly cloth: Colour;
  readonly wrap: Colour;
}

/** The characters players choose from (their ids are stored on players; keep them). Lay clothes only: never a monk's robes. */
export const PLAYERS: Readonly<Record<string, PlayerLook>> = {
  indigo: { name: "Indigo", base: "male-a", skin: "skin-3", hair: "hair", cloth: "indigo", wrap: "whitewash" },
  ochre: { name: "Ochre", base: "female-d", skin: "skin-1", hair: "hair", cloth: "ochre", wrap: "sal" },
  clay: { name: "Clay", base: "male-d", skin: "skin-4", hair: "hair", cloth: "clay", wrap: "straw" },
  leaf: { name: "Leaf", base: "female-b", skin: "skin-5", hair: "hair-brown", cloth: "cloth-green", wrap: "whitewash" },
  sky: { name: "Sky", base: "male-b", skin: "skin-2", hair: "hair-brown", cloth: "cloth-sky", wrap: "white" },
  rose: { name: "Rose", base: "female-e", skin: "skin-4", hair: "hair", cloth: "cloth-rose", wrap: "straw" },
};

const FEMALE: ReadonlySet<Base> = new Set(["female-b", "female-c", "female-d", "female-e"]);

/**
 * A player's clothes in an era. Ancient: a sari, or a dhoti with an upper
 * cloth over a bare chest, barefoot. Modern: a kurta over trousers, or a
 * kameez over salwar with a dupatta, with sandals.
 */
export function playerCharacter(look: PlayerLook, era: "ancient" | "modern"): CharacterDef {
  const female = FEMALE.has(look.base);
  const common: Outfit = { skin: look.skin, hair: look.hair, beard: look.hair, collar: look.wrap, accent: look.wrap, cap: look.cloth };
  if (era === "ancient") {
    return female
      ? { base: look.base, outfit: { ...common, top: look.cloth, bottom: look.cloth, belt: look.wrap, ...barefoot(look.skin) }, extras: { torso: [drape(look.wrap)] } }
      : { base: look.base, outfit: { ...common, top: look.skin, "top@leg": look.cloth, bottom: look.cloth, belt: look.cloth, collar: look.skin, accent: look.skin, "shoes@head": look.skin, ...barefoot(look.skin) }, extras: { torso: [drape(look.wrap)] } };
  }
  return female
    ? { base: look.base, outfit: { ...common, top: look.cloth, bottom: look.wrap, belt: look.cloth, shoes: "sandal", soles: "leather", "shoes@head": look.skin }, extras: { torso: [kurtaHem(look.cloth), ...dupatta(look.wrap)] } }
    : { base: look.base, outfit: { ...common, top: look.cloth, "top@leg": look.wrap, bottom: look.wrap, belt: look.cloth, shoes: "sandal", soles: "leather", "shoes@head": look.skin }, extras: { torso: [kurtaHem(look.cloth)] } };
}
