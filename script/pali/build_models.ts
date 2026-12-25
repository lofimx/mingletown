// Builds Pali's models into public/pali/assets/ (committed, like Kenney
// Mini's): the atlas every model is painted from, the characters (Kenney's
// rig repainted, with extras and gestures), the animals, Kenney props
// repainted, and the objects generated in code.
//
//   node script/pali/build_models.ts [characters|animals|objects ...]   (default: all)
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
import { writeModel, writeRepainted, writeRig } from "./models/glb.ts";
import { GENERATED, REPAINTED } from "./models/objects/index.ts";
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
    for (const era of ["ancient", "modern"] as const) {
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

const STEPS: Record<string, () => Promise<number>> = { characters, animals, objects };

const wanted = process.argv.slice(2);
await atlas();
for (const [name, step] of Object.entries(STEPS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(`${name}: ${await step()} models`);
}
