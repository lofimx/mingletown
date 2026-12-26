// Builds Pali's models into public/pali/assets/ (committed, like Kenney
// Mini's): the atlas every model is painted from, the characters (Kenney's
// rig repainted, with extras and gestures), the animals, Kenney props
// repainted, the objects generated in code, and the pictures of everyday words.
//
//   node script/pali/build_models.ts [characters|animals|creatures|merveilles|objects|pictures|ride ...]   (default: all)
//
// The Kenney sources come from script/pali/import_kenney.sh. Afterwards,
// `node script/pali/render_models.ts previews` renders the character
// picker's pictures.
import { writeFile, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PNG } from "pngjs";
import { bodyOf, nodesOf } from "./models/geometry.ts";
import { GESTURES } from "./models/clips.ts";
import { NPCS, PLAYERS, painter, playerCharacter, type CharacterDef } from "./models/characters.ts";
import { ANIMALS } from "./models/animals.ts";
import { CREATURES, HERDS, MONSTERS, REPAINTED_MONSTERS } from "./models/creatures.ts";
import { MERVEILLES } from "./models/merveilles.ts";
import { writeModel, writeRepainted, writeRig } from "./models/glb.ts";
import { GENERATED, REPAINTED } from "./models/objects/index.ts";
import { PICTURES } from "./models/pictures.ts";
import { RIDE } from "./models/ride.ts";
import { byTable } from "./models/remap.ts";
import { ATLAS, atlasPixels } from "./models/palette.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const ASSETS = join(ROOT, "public/pali/assets");
const KENNEY = join(ROOT, "script/pali/kenney");

async function atlas(): Promise<void> {
  const png = new PNG({ width: ATLAS.size, height: ATLAS.size });
  png.data = Buffer.from(atlasPixels());
  await mkdir(join(ASSETS, "Textures"), { recursive: true });
  await writeFile(join(ASSETS, "Textures/colormap.png"), PNG.sync.write(png));
}

async function character(key: string, def: CharacterDef): Promise<void> {
  const name = key.split("/").pop()!;
  await writeRepainted(join(ASSETS, `${key}.glb`), ASSETS, {
    source: join(KENNEY, `characters/character-${def.base}.glb`),
    name,
    paint: painter(def.base, def.outfit, key),
    extras: def.extras,
    clips: GESTURES,
    scale: def.scale,
  });
}

async function characters(): Promise<number> {
  let n = 0;
  for (const [id, look] of Object.entries(PLAYERS)) {
    for (const era of ["ancient", "modern", "dream"] as const) {
      await character(`characters/${id}-${era}`, playerCharacter(look, era));
      n++;
    }
  }
  for (const [persona, def] of Object.entries(NPCS)) {
    await character(`characters/npc/${persona}`, def);
    n++;
  }
  return n;
}

async function animals(): Promise<number> {
  for (const [name, make] of Object.entries(ANIMALS)) {
    const { rig, clips } = make();
    await writeRig(join(ASSETS, `animals/${name}.glb`), ASSETS, rig, clips);
  }
  return Object.keys(ANIMALS).length;
}

/** The dream realm's people, herds and monsters. */
async function creatures(): Promise<number> {
  const rigs = [["characters/npc", CREATURES], ["animals", HERDS], ["monsters", MONSTERS]] as const;
  for (const [dir, all] of rigs) {
    for (const [name, make] of Object.entries(all)) {
      const { rig, clips } = make();
      await writeRig(join(ASSETS, `${dir}/${name}.glb`), ASSETS, rig, clips);
    }
  }
  for (const [name, { source, colours, extras, scale }] of Object.entries(REPAINTED_MONSTERS)) {
    await writeRepainted(join(ASSETS, `monsters/${name}.glb`), ASSETS, { source: join(KENNEY, `${source}.glb`), name, paint: byTable(colours, name), extras, scale });
  }
  return rigs.reduce((n, [, all]) => n + Object.keys(all).length, 0) + Object.keys(REPAINTED_MONSTERS).length;
}

async function objects(): Promise<number> {
  for (const [key, make] of Object.entries(GENERATED)) {
    const made = make();
    await writeModel(join(ASSETS, `${key}.glb`), ASSETS, key, bodyOf(made), nodesOf(made));
  }
  for (const [key, { source, colours }] of Object.entries(REPAINTED)) {
    await writeRepainted(join(ASSETS, `${key}.glb`), ASSETS, { source: join(KENNEY, `${source}.glb`), name: key, paint: byTable(colours, key) });
  }
  return Object.keys(GENERATED).length + Object.keys(REPAINTED).length;
}

/** Everyday words' pictures. */
async function pictures(): Promise<number> {
  for (const [key, make] of Object.entries(PICTURES)) await writeModel(join(ASSETS, `pictures/${key}.glb`), ASSETS, key, make(), {});
  return Object.keys(PICTURES).length;
}

/** The little creatures to collect. */
async function merveilles(): Promise<number> {
  for (const [key, make] of Object.entries(MERVEILLES)) {
    const { rig, clips } = make();
    await writeRig(join(ASSETS, `merveilles/${key}.glb`), ASSETS, rig, clips);
  }
  return Object.keys(MERVEILLES).length;
}

/** The underground rollercoaster: its cars, and what it serves. */
async function ride(): Promise<number> {
  for (const [key, make] of Object.entries(RIDE)) await writeModel(join(ASSETS, `ride/${key}.glb`), ASSETS, key, make(), {});
  return Object.keys(RIDE).length;
}

const STEPS: Record<string, () => Promise<number>> = { characters, animals, creatures, merveilles, objects, pictures, ride };

const wanted = process.argv.slice(2);
await atlas();
for (const [name, step] of Object.entries(STEPS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(`${name}: ${await step()} models`);
}
