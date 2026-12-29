// Every object model by its catalogue key (app/frontend/pali/core/catalogue.json):
// generated in code, or a Kenney model repainted from Pali's atlas.
import type { Model } from "../geometry.ts";
import type { Colour } from "../palette.ts";
import * as france from "./france.ts";
import * as gallia from "./gallia.ts";
import * as castle from "./castle.ts";
import * as capharnaum from "./capharnaum.ts";
import * as japan from "./japan.ts";
import * as jetavana from "./jetavana.ts";
import * as quebec from "./quebec.ts";
import * as sewers from "./sewers.ts";
import * as sineru from "./sineru.ts";
import * as village from "./village.ts";

export const GENERATED: Readonly<Record<string, () => Model>> = {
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
  // Dhamma Suttama and Montebello
  ...quebec.ground,
  "white-pine-snow": quebec.whitePine, "spruce-snow": quebec.spruce, "maple-bare": quebec.maple, birch: quebec.birch, snowbank: quebec.snowbank,
  "suttama-main": quebec.mainBuilding, "suttama-annex": quebec.annex, "privacy-fence": quebec.privacyFence, "stone-wall": quebec.stoneWall,
  "meditation-hall-suttama": quebec.meditationHall, "cubby-shelf": quebec.cubbyShelf, "dining-hall-suttama": quebec.diningHall,
  "dining-table-trestle": quebec.trestleTable, "residence-suttama": quebec.residence, "office-suttama": quebec.office,
  "adirondack-chair": quebec.adirondack, kyizi: quebec.kyizi, woodpile: quebec.woodpile, pickup: quebec.pickup, mailbox: quebec.mailbox,
  "church-quebec": quebec.church, "house-quebec": quebec.house, depanneur: quebec.depanneur, "casse-croute": quebec.casseCroute,
  "stop-sign": quebec.stopSign, snowman: quebec.snowman, canoe: quebec.canoe,
  "room-key": quebec.roomKey, tuque: quebec.tuque, "maple-candy": quebec.mapleCandy, milk: quebec.milk,
  // Dhamma Mahi and Champignelles
  ...france.ground,
  "oak-bare": france.oak, hedge: france.hedge, "mahi-main": france.mainBuilding, farmhouse: france.farmhouse, "farmhouse-stone": france.farmhouseStone,
  barn: france.barn, pavilion: france.pavilion, "meditation-hall-mahi": france.meditationHall, "cells-mahi": france.cell,
  "dining-hall-mahi": france.diningHall, "dining-table-cafe": france.cafeTable, "church-burgundy": france.church, boulangerie: france.boulangerie,
  "cafe-terrace": france.cafeTerrace, mairie: france.mairie, auberge: france.inn, "auberge-quebec": quebec.inn, "guest-house-jp": japan.guestHouse, lavoir: france.lavoir, bicycle: france.bicycle, "car-small": france.car,
  baguettes: france.baguettes, "hall-key": france.hallKey,
  // Dhamma Adicca and Mutsuzawa
  ...japan.ground,
  cedar: japan.cedar, bamboo: japan.bamboo, persimmon: japan.persimmon, camellia: japan.camellia, "meditation-hall-adicca": japan.meditationHall,
  "dining-hall-adicca": japan.diningHall, "cell-jp": japan.cell, "slat-fence": japan.slatFence, "round-garden": japan.roundGarden,
  dormitory: japan.dormitory, "servers-cottage": japan.cottage, getabako: japan.getabako, "house-jp": japan.house, konbini: japan.konbini,
  "vending-machine": japan.vendingMachine, jizo: japan.jizo, torii: japan.torii, "stone-steps": japan.stoneSteps, "kei-truck": japan.keiTruck,
  "bus-stop": japan.busStop, slippers: japan.slippers, onigiri: japan.onigiri,
  // Insomnia's Gallia, its obstacles and things, and beds everywhere
  ...gallia.ground,
  "dream-tree": gallia.dreamTree, "night-tree": gallia.nightTree, "giant-flower": gallia.giantFlower, toadstools: gallia.toadstools,
  "lantern-mushroom": gallia.lanternMushroom, burrow: gallia.burrow, "burrow-bakery": gallia.bakery, "cheese-house": gallia.cheeseHouse,
  pickets: gallia.pickets, "flower-arch": gallia.flowerArch, "picnic-blanket": gallia.blanket, fountain: gallia.fountain,
  "carrot-tower": gallia.carrotTower, "ice-cream-cart": gallia.iceCreamCart, "carrot-patch": gallia.carrotPatch, "unicorn-hall": gallia.unicornHall,
  "sheriff-office": gallia.sheriffOffice, "unicorn-house": gallia.stable, "mushroom-house": gallia.mushroomHouse, "mushroom-inn": gallia.mushroomInn,
  "party-table": gallia.partyTable, lanterns: gallia.lanterns, crossroads: gallia.crossroads, rainbow: gallia.rainbow,
  roadblock: gallia.roadblock, shadow: gallia.shadow, stream: gallia.stream, ford: gallia.ford,
  brambles: gallia.brambles, "bed-dream": gallia.dreamBed, "cle-barriere": gallia.gateKey, "baguette": gallia.baguette,
  "fromage": gallia.cheese, "menthe": gallia.mint, "the": gallia.tea, "panier": gallia.picnicBasket,
  "lumiere": gallia.light, "feu": gallia.fire, "glace": gallia.flake, "carotte": gallia.bigCarrot,
  "herbe-bleue": gallia.herb("herb-blue"), "herbe-rouge": gallia.herb("herb-red"), "herbe-argent": gallia.herb("herb-silver"), "tambour": gallia.drum,
  "plume": gallia.featherOf, "rubis": gallia.ruby, "etoile": gallia.sheriffStar, "baton": gallia.stick,
  "arc": gallia.bow, "epee": gallia.sword,
  // Capharnaüm and the mountain
  ...capharnaum.ground,
  "bridge-rail": capharnaum.bridgeRail, kettle: capharnaum.kettle, "city-wall": capharnaum.cityWall, "capharnaum-gate": capharnaum.cityGate,
  "house-rose": capharnaum.houseRose, "house-honey": capharnaum.houseHoney, "house-teal": capharnaum.houseTeal, "hotel-aubergine": capharnaum.hotel,
  smithy: capharnaum.smithy, anvil: capharnaum.anvil, "bric-a-brac": capharnaum.bricABrac, "ver-livre": capharnaum.verLivre,
  "tome-de-chevre": capharnaum.tomeDeChevre, gratin: capharnaum.gratin, terrace: capharnaum.terrace, "crepe-stand": capharnaum.crepeStand,
  "stall-fruit": capharnaum.stallFruit, "stall-cloth": capharnaum.stallCloth, "stall-fish": capharnaum.stallFish, "stall-cheese": capharnaum.stallCheese,
  crates: capharnaum.crates, "street-lamp": capharnaum.streetLamp, laundry: capharnaum.laundry, stairs: capharnaum.stairs,
  stage: capharnaum.stage, "story-book": capharnaum.storyBook, easel: capharnaum.easel, gallery: capharnaum.gallery,
  "big-top": capharnaum.bigTop, cannon: capharnaum.cannon, "circus-ball": capharnaum.circusBall,
  cathedral: capharnaum.cathedral, tombstone: capharnaum.tombstone, "tomb-cross": capharnaum.tombCross, railings: capharnaum.railings,
  crag: capharnaum.crag, "snow-crag": capharnaum.snowCrag, "cave-wall": capharnaum.caveWall, stalagmite: capharnaum.stalagmite, crystal: capharnaum.crystal,
  bones: capharnaum.bones, "cave-mouth": capharnaum.mouth, "iron-gate": capharnaum.ironGate, hoard: capharnaum.hoard, brazier: capharnaum.brazier,
  column: capharnaum.column, "bell-sun": capharnaum.bellSun, "bell-moon": capharnaum.bellMoon, "bell-star": capharnaum.bellStar,
  "stone-door": capharnaum.stoneDoor, "phoenix-temple": capharnaum.temple, cloud: capharnaum.cloud,
  caillou: capharnaum.trollPebble, passeport: capharnaum.passport, charbon: capharnaum.coal, lanterne: capharnaum.lantern, toile: capharnaum.cobweb,
  "plume-noire": capharnaum.blackFeather, colombe: capharnaum.dove, enigmes: capharnaum.riddleBook, clochette: capharnaum.goatBell, "nez-rouge": capharnaum.redNose,
  "cle-ciel": capharnaum.skyKey, "plume-feu": capharnaum.firePlume, couronne: capharnaum.crown, "grande-epee": capharnaum.longSword,
  // The sewers, and the underground rollercoaster's stations
  ...sewers.ground,
  manhole: sewers.manhole, ladder: sewers.ladder, "sewer-wall": sewers.wall, "sewer-pipe": sewers.pipe, "coaster-track": sewers.track, coaster: sewers.train,
  "sewer-lamp": sewers.lamp, "rubber-duck": sewers.duck,
  // The witch's castle
  ...castle.ground,
  "witch-castle": castle.castle, drawbridge: castle.drawbridge, lever: castle.lever, "castle-wall": castle.wall, "castle-door": castle.door,
  doormat: castle.doormat, "spiral-stairs": castle.spiral, zipline: castle.zipline, slide: castle.slide, "cushion-green": castle.cushion,
  "hollow-wall": castle.hollow, "fireman-pole": castle.pole, "sewing-table": castle.sewingTable, "boot-shelf": castle.bootShelf,
  "rolling-ladder": castle.rollingLadder, "hat-pile": castle.hatPile, "fabric-rolls": castle.fabric, "silly-toilet": castle.toilet,
  "paper-lever": castle.paperLever, "paper-rolls": castle.paper, "coin-bath": castle.bath, "bubble-shower": castle.shower, bubbles: castle.bubbles,
  trampoline: castle.trampoline, "high-table": castle.highTable, springboard: castle.springboard, teapot: castle.teapot, genie: castle.genie,
  "witch-oven": castle.oven, placard: castle.placard, "witch-chest": castle.chest, "bed-stars": castle.bedStars, "bed-moons": castle.bedMoons,
  stuffie: castle.stuffie, "bookcase-cool": castle.bookcaseCool, "bookcase-warm": castle.bookcaseWarm, armchair: castle.armchair,
  "open-book": castle.openBook, cauldron: castle.cauldron, "mortar-table": castle.mortar, "herb-rope": castle.herbRope,
  "lantern-plant": castle.lanternPlant, "gem-stalagmite": castle.gemStalagmite, "pedestal-diamond": castle.pedestalDiamond,
  "pedestal-amethyst": castle.pedestalAmethyst, "pedestal-gold": castle.pedestalGold, "pedestal-tall": castle.pillar, "ledge-rock": castle.ledgeRock,
  "crystal-steps": castle.crystalSteps, "crystal-slope": castle.crystalSlope, "giant-tree": castle.giantTree, "hanging-vines": castle.vines,
  "lichen-rock": castle.lichenRock, pumpkin: castle.pumpkin, acorn: castle.acorn, lavande: castle.lavender, "amour-en-cage": castle.lanternFlower,
  "fleur-sechee": castle.driedFlower, grimoire: castle.grimoire, poudre: castle.powder, "rubis-sorciere": castle.bigRuby, ecaille: castle.scaleOf,
  "cle-chateau": castle.castleKey, bretzel: castle.pretzel, "pomme-amour": castle.candiedApple, "bonbon-mais": castle.candyCorn,
  "the-sorciere": castle.cup, "livre-fees": castle.bookFees, "livre-chene": castle.bookChene, "livre-gland": castle.bookGland,
  "livre-belle": castle.bookBelle, "livre-alibaba": castle.bookAlibaba,
  bed: gallia.bed, futon: gallia.futon, "sleeping-mat": gallia.sleepingMat,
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

/** Catalogue keys with no model: "block" fills the rest of a big building's footprint and is never drawn; an "npc" or a "monster" is drawn as their character. */
export const UNDRAWN: ReadonlySet<string> = new Set(["block", "npc", "monster"]);
