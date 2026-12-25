// Every object model by its catalogue key (app/frontend/pali/core/catalogue.json):
// generated in code, or a Kenney model repainted from Pali's atlas.
import type { Building, Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import * as jetavana from "./jetavana.ts";
import * as sineru from "./sineru.ts";
import * as village from "./village.ts";

export const GENERATED: Readonly<Record<string, () => Part[] | Building>> = {
  ...village.ground,
  // Both eras
  tree: village.tree, flowers: village.flowers, sign: village.sign,
  // The village
  house: village.house, well: village.well, "potter-wheel": village.potterWheel, kiln: village.kiln, fire: village.fire,
  field: village.field, "ox-cart": village.oxCart, stool: village.stool, mat: village.mat, basket: village.basket, "clay-bowl": village.clayBowl,
  lamp: village.lamp, "mud-wall": village.mudWall, "city-gate": village.cityGate, "drying-rack": village.dryingRack, river: village.river,
  // Jetavana
  kuti: jetavana.kuti, "assembly-hall": jetavana.assemblyHall, "bodhi-tree": jetavana.bodhiTree, railing: jetavana.railing,
  "meditation-hall-ancient": jetavana.meditationHall, "teachers-seat": jetavana.teachersSeat,
  pagoda: jetavana.pagoda, cell: jetavana.cell, "robes-line": jetavana.robesLine, gong: jetavana.gong,
  "alms-bowl": jetavana.almsBowl,
  // Dhamma Sineru
  "pagoda-modern": sineru.pagodaModern, "cell-modern": sineru.cellModern, "meditation-hall": sineru.meditationHall,
  "teachers-seat-modern": sineru.teachersSeatModern,
  "dining-hall": sineru.diningHall, residence: sineru.residence, "centre-gate": sineru.centreGate,
  "terrace-wall": sineru.terraceWall, "prayer-flags": sineru.prayerFlags, jeep: sineru.jeep, cushion: sineru.cushion,
  "dining-table": sineru.diningTable, kitchen: sineru.kitchen, office: sineru.office, "office-desk": sineru.officeDesk,
  "phone-locker": sineru.phoneLocker, "gas-cylinders": sineru.gasCylinders, vegetables: sineru.vegetables, "tea-table": sineru.teaTable,
};

/** Kenney models used as they are, repainted: the source (pack/model in script/pali/kenney) and Kenney swatch → Pali colour. */
export const REPAINTED: Readonly<Record<string, { source: string; colours: Readonly<Record<string, Colour>> }>> = {
  "water-pot": { source: "dungeon/pot", colours: { c3r3: "clay", c13r3: "ochre" } },
  rock: { source: "dungeon/stones", colours: { c9r3: "rock" } },
  bush: { source: "forest/plant", colours: { c3r3: "leaf-light" } },
  fence: { source: "forest/fence", colours: { c15r3: "sal", c3r2: "straw" } },
  pine: { source: "forest/tree", colours: { c15r3: "bark", c3r3: "pine" } },
  bench: { source: "skate/bench", colours: { c3r3: "steel-dark", c9r2: "mid-blue" } },
};

/** Catalogue keys with no model: "block" fills the rest of a big building's footprint and is never drawn; an "npc" is drawn as their character. */
export const UNDRAWN: ReadonlySet<string> = new Set(["block", "npc"]);
