import { describe, expect, it } from "vitest";
import { CREATURES } from "./creatures.ts";
import { NPCS, PLAYERS, painter, playerCharacter } from "./characters.ts";

const at = (swatch: string, bone: string | null, x = 0, y = 0.3, z = 0) => ({ swatch, bone, x, y, z });

describe("painter", () => {
  const paint = painter("male-a", { skin: "skin-3", hair: "hair", top: "saffron", "top@arm-right": "skin-3", bottom: "indigo" }, "test");

  it("paints each swatch by its role in the body, with an outfit's colour for that role", () => {
    expect(paint(at("c9r2", "torso"))).toBe("saffron");
    expect(paint(at("c1r1", "leg-left"))).toBe("indigo");
  });

  it("lets an outfit dress one bone differently (a monk's bare right shoulder)", () => {
    expect(paint(at("c9r2", "arm-right"))).toBe("skin-3");
    expect(paint(at("c9r2", "arm-left"))).toBe("saffron");
  });

  it("lets a body give a swatch another role on one bone (soles on the feet, lenses on the face)", () => {
    expect(paint(at("c15r3", "leg-left"))).toBe("leather");
    expect(paint(at("c15r3", "head"))).toBe("skin-3"); // Kenney's glasses become skin in both eras
  });

  it("finds the eyes in a body whose eyes share the hair's swatch", () => {
    expect(paint(at("c7r3", "head", 0.05, 0.47, 0.16))).toBe("eye");
    expect(paint(at("c7r3", "head", 0.05, 0.62, 0.16))).toBe("hair");
  });

  it("refuses a swatch the body doesn't know, or a role the outfit doesn't colour", () => {
    expect(() => paint(at("c0r0", "torso"))).toThrow("male-a has no role for swatch c0r0");
    expect(() => painter("male-a", {}, "bare")(at("c9r2", "torso"))).toThrow("bare: no colour for top");
  });
});

describe("characters", () => {
  const ROBES = new Set(["saffron", "saffron-light", "robe-brown"]);

  it("players wear lay clothes in both eras, never a monk's robes", () => {
    for (const look of Object.values(PLAYERS)) {
      for (const era of ["ancient", "modern"] as const) {
        const colours = Object.values(playerCharacter(look, era).outfit);
        expect(colours.filter((c) => ROBES.has(c as string))).toEqual([]);
      }
    }
  });

  it("players go barefoot in the time of the Buddha and wear sandals today", () => {
    const ancient = playerCharacter(PLAYERS.indigo, "ancient").outfit;
    const modern = playerCharacter(PLAYERS.indigo, "modern").outfit;
    expect(ancient.shoes).toBe(PLAYERS.indigo.skin);
    expect(modern.shoes).toBe("sandal");
  });

  it("the monk and the novice are shaved, in robes, one shoulder bare", () => {
    for (const id of ["elder_monk", "novice"]) {
      const { outfit, extras } = NPCS[id];
      expect(outfit.hair).toBe(outfit.skin);
      expect(ROBES.has(outfit.top as string)).toBe(true);
      expect(outfit["top@arm-right"]).toBe(outfit.skin);
      expect(extras?.torso?.length).toBeGreaterThan(1); // the robe's drape and the bowl
    }
  });

  it("has a character for every human persona (creatures.test.ts has the rest)", async () => {
    const { readdirSync } = await import("node:fs");
    const personas = readdirSync("app/models/pali/npcs").map((f) => f.replace(/\.yml$/, "")).filter((id) => !(id in CREATURES)).sort();
    expect(Object.keys(NPCS).sort()).toEqual(personas);
  });
});
