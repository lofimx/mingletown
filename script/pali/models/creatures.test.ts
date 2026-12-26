import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NPCS } from "./characters.ts";
import { CREATURES } from "./creatures.ts";

const people = readdirSync("app/models/pali/npcs").map((f) => f.replace(".yml", ""));

describe("creatures", () => {
  it("has a body for everyone in the dream realm who isn't human (characters.ts), and for nobody else", () => {
    expect(Object.keys(CREATURES).sort()).toEqual(people.filter((id) => id.startsWith("ga_") && !(id in NPCS)).sort());
  });

  it("shares no name with the people", () => {
    expect(Object.keys(CREATURES).filter((id) => id in NPCS)).toEqual([]);
  });

  it("is built, with a portrait, and can walk, stand and gesture", () => {
    for (const id of Object.keys(CREATURES)) {
      const file = `public/pali/assets/characters/npc/${id}.glb`;
      expect(existsSync(`public/pali/assets/characters/previews/${id}.png`), id).toBe(true);
      const glb = readFileSync(file).toString("latin1");
      for (const clip of ["idle", "walk", "emote-yes", "emote-no"]) expect(glb.includes(`"${clip}"`), `${id}: ${clip}`).toBe(true);
    }
  });
});
