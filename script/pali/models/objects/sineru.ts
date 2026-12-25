// Dhamma Sineru, a meditation centre on a Sikkim hillside today (pure):
// white buildings trimmed in blue, a white pagoda with a gold zedi cone
// (gold used sparingly: the cone, its parasol and nothing else), cells,
// terraces, prayer flags on the road, the driver's jeep, the meditation
// hall (walked into) with its cushions and the teacher's seat, and the
// dining hall's steel plates. Doors towards +z.
import { beam, block, gable, lathe, move, prism, turnY, wheel, type Building, type Part } from "../geometry.ts";
import type { Colour } from "../palette.ts";

/** A window: a pale frame round dark glass, on a wall facing +z at (x, y, z). */
function window(x: number, y: number, z: number, w = 0.22, h = 0.22): Part[] {
  return [block(w + 0.05, h + 0.05, 0.03, "pale-blue", x, y - 0.025, z, 0.008), block(w, h, 0.035, "glass", x, y, z + 0.004, 0.006)];
}

/** A window on a side wall (facing ±x). */
function sideWindow(x: number, y: number, z: number, w = 0.22, h = 0.22): Part[] {
  return window(0, y, 0, w, h).map((p) => move(turnY(p, Math.sign(x) * Math.PI / 2), x, 0, z));
}

/** A building of w × d centred on (ox, oz), walls h tall, with a gable roof (ridge along x) in a blue. */
function building(w: number, d: number, h: number, ox: number, oz: number, wall: Colour, roof: Colour): Part[] {
  return [
    block(w + 0.08, 0.1, d + 0.08, "concrete", ox, 0, oz, 0.02),
    block(w, h, d, wall, ox, 0.1, oz, 0.03),
    block(w + 0.04, 0.06, d + 0.04, "pale-blue", ox, 0.1 + h - 0.06, oz, 0.015), // a blue band under the eaves
    move(gable(w + 0.3, d + 0.3, Math.min(0.55, d * 0.35), roof), ox, 0.1 + h, oz),
  ];
}

/** The meditation pagoda, 3 × 3 cells: white octagonal tiers with blue bands, and a gold zedi cone with its parasol. */
export function pagodaModern(): Part[] {
  const doors = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2;
    return move(turnY(block(0.24, 0.4, 0.05, "deep-blue", 0, 0, 0, 0.01), a), Math.sin(a) * 1.0, 0.36, Math.cos(a) * 1.0);
  });
  const o = { phase: Math.PI / 8 };
  return [
    prism(8, 1.45, 0.2, "concrete", 1.45, o),
    move(prism(8, 1.3, 0.16, "white", 1.3, o), 0, 0.2, 0),
    move(prism(8, 1.02, 0.55, "white", 1.02, o), 0, 0.36, 0),
    ...doors,
    move(prism(8, 1.08, 0.06, "mid-blue", 1.08, o), 0, 0.91, 0),
    move(prism(8, 0.8, 0.3, "white", 0.7, o), 0, 0.97, 0),
    move(prism(8, 0.74, 0.05, "mid-blue", 0.74, o), 0, 1.27, 0),
    move(lathe([[0.62, 0], [0.55, 0.15], [0.38, 0.35], [0.2, 0.6], [0.12, 0.85], [0.06, 1.05], [0, 1.25]], 12, "gold"), 0, 1.32, 0),
    move(lathe([[0.16, 0], [0.1, 0.05], [0, 0.07]], 10, "gold"), 0, 2.4, 0),
  ];
}

/** A meditation cell: three white walls open towards +z, a blue trim, a cushion inside. */
export function cellModern(): Part[] {
  return [
    block(0.94, 0.06, 0.94, "concrete", 0, 0, 0, 0.015),
    block(0.94, 0.62, 0.1, "white", 0, 0.06, -0.42, 0.02),
    block(0.1, 0.62, 0.94, "white", -0.42, 0.06, 0, 0.02),
    block(0.1, 0.62, 0.94, "white", 0.42, 0.06, 0, 0.02),
    block(0.98, 0.05, 0.14, "pale-blue", 0, 0.68, -0.42, 0.015),
    block(0.14, 0.05, 0.98, "pale-blue", -0.42, 0.68, 0, 0.015),
    block(0.14, 0.05, 0.98, "pale-blue", 0.42, 0.68, 0, 0.015),
    ...cushion().map((p) => move(p, 0, 0.06, -0.12)),
  ];
}

/** Four strips t wide and h high round the lines x = ±X and z = ±Z, from height y: a footing, a band. */
function ring(X: number, Z: number, t: number, h: number, y: number, colour: Colour): Part[] {
  return [
    block(2 * X + t, h, t, colour, 0, y, -Z, 0.01), block(2 * X + t, h, t, colour, 0, y, Z, 0.01),
    block(t, h, 2 * Z - t, colour, -X, y, 0, 0.01), block(t, h, 2 * Z - t, colour, X, y, 0, 0.01),
  ];
}

/**
 * The meditation hall, 7 × 5 cells round its anchor, walked into through a
 * door in the middle of its front (+z) wall: white walls along the middle
 * of its edge cells (which block), tall windows; its floor is the map's
 * ground, and the cushions and the teacher's seat are objects of their
 * own. The deep-blue
 * roof is a node of its own, hidden while you're inside.
 */
/**
 * A walk-in centre hall, 7 × 5 cells (catalogue hall [7, 5]): walls on its
 * edge, a door in the middle of the front (+z), windows, a coloured band
 * under the eaves, a footing, and a gable roof (a separate node, hidden
 * while you're inside). The meditation hall and the dining hall differ only
 * in their colours.
 */
function centreHall(wall: Colour, band: Colour, roof: Colour, X = 3, Z = 2): Building {
  const h = 0.68, t = 0.14, door = 0.6, y = 0.1;
  const front = X - door / 2;
  const across = X === 3 ? [-2.2, -1.2, 1.2, 2.2] : [-1.2, 1.2];
  const windows = across.flatMap((x) => [...window(x, y + 0.24, Z + t / 2, 0.22, 0.34), ...window(x, y + 0.24, -Z - t / 2 - 0.035, 0.22, 0.34)]);
  return {
    body: [
      ...ring(X, Z, 0.3, y, 0, "concrete"),
      block(2 * X + t, h, t, wall, 0, y, -Z, 0.02),
      block(t, h, 2 * Z, wall, -X, y, 0, 0.02), block(t, h, 2 * Z, wall, X, y, 0, 0.02),
      block(front, h, t, wall, -(door / 2 + front / 2), y, Z, 0.02), block(front, h, t, wall, door / 2 + front / 2, y, Z, 0.02),
      block(door, 0.1, t + 0.02, wall, 0, y + h - 0.1, Z, 0.01), // over the door
      ...ring(X, Z, t + 0.04, 0.06, y + h - 0.06, band), // a band under the eaves
      block(0.9, 0.06, 0.3, "concrete", 0, 0, Z + 0.3, 0.015), // the step
      ...windows,
      ...[-1, 1].flatMap((z) => [...sideWindow(X + t / 2, y + 0.24, z, 0.22, 0.34), ...sideWindow(-X - t / 2, y + 0.24, z, 0.22, 0.34)]),
    ],
    roof: [move(gable(2 * X + 0.5, 2 * Z + 0.5, 0.9, roof), 0, y + h, 0)],
  };
}

/** The meditation hall: white walls, a pale-blue band, a deep-blue roof. */
export function meditationHall(): Building {
  return centreHall("white", "pale-blue", "deep-blue");
}

/** The dining hall, with the kitchen at its back: cream walls, a mid-blue band and roof. */
export function diningHall(): Building {
  return centreHall("cream", "mid-blue", "mid-blue");
}

/** The office, 5 × 5 cells (catalogue hall [5, 5]): the meditation hall's colours, smaller. Registrations, rooms, schedules, phones. */
export function office(): Building {
  return centreHall("white", "pale-blue", "mid-blue", 2, 2);
}

/** The office desk, facing +z: a wooden desk with the register open on it, a pen, a telephone and a stack of forms. */
export function officeDesk(): Part[] {
  return [
    block(0.8, 0.04, 0.45, "sal", 0, 0.3, 0, 0.01),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => block(0.05, 0.3, 0.05, "sal-light", x * 0.36, 0, z * 0.18, 0.008)),
    block(0.26, 0.015, 0.2, "white", -0.12, 0.34, 0.04, 0.003), block(0.008, 0.02, 0.2, "deep-blue", -0.12, 0.34, 0.04, 0), // the register
    block(0.12, 0.05, 0.1, "timber", 0.24, 0.34, -0.06, 0.012), // the telephone
    ...[0, 1, 2].map((i) => block(0.16, 0.012, 0.2, i % 2 ? "cream" : "white", 0.22, 0.34 + i * 0.012, 0.1, 0.002)), // forms
  ];
}

/** A steel cupboard of pigeonholes, facing +z, where students hand in their phones for the course. */
export function phoneLocker(): Part[] {
  const holes: Part[] = [];
  for (let row = 0; row < 4; row++) for (const x of [-0.18, 0, 0.18]) holes.push(block(0.14, 0.12, 0.02, "steel-dark", x, 0.1 + row * 0.16, 0.13, 0.004));
  return [block(0.6, 0.72, 0.26, "steel", 0, 0, 0, 0.015), ...holes];
}

/** Two LPG cylinders (red, with steel valves), chained to the wall outside the kitchen. */
export function gasCylinders(): Part[] {
  return [-0.13, 0.13].flatMap((x) => [
    move(lathe([[0, 0], [0.11, 0], [0.12, 0.05], [0.12, 0.38], [0.08, 0.44], [0.04, 0.46], [0, 0.46]], 12, "flag-red"), x, 0, 0),
    move(prism(6, 0.03, 0.05, "steel"), x, 0.46, 0),
  ]);
}

/** Crates of vegetables from the market, off the jeep: cauliflowers, tomatoes, greens. */
export function vegetables(): Part[] {
  const crate = (x: number, z: number, colour: Colour) => [
    block(0.32, 0.16, 0.26, "sal-light", x, 0, z, 0.01),
    ...[-0.08, 0.08].flatMap((dx) => [-0.06, 0.06].map((dz) => move(prism(6, 0.06, 0.05, colour, 0.01), x + dx, 0.16, z + dz))),
  ];
  return [...crate(-0.18, 0.05, "white"), ...crate(0.18, 0.05, "flag-red"), ...crate(0, -0.22, "leaf-light")];
}

/** The tea table by the gate: a steel urn with its tap, and glasses of milky tea. */
export function teaTable(): Part[] {
  return [
    block(0.6, 0.04, 0.4, "sal", 0, 0.32, 0, 0.01),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => block(0.04, 0.32, 0.04, "sal-light", x * 0.26, 0, z * 0.16, 0.008)),
    move(lathe([[0, 0], [0.1, 0], [0.11, 0.2], [0.08, 0.26], [0, 0.27]], 10, "steel"), -0.12, 0.36, 0),
    block(0.03, 0.03, 0.06, "steel-dark", -0.12, 0.4, 0.11, 0.005),
    ...[0.08, 0.18].map((x) => move(prism(8, 0.035, 0.08, "cream"), x, 0.36, 0.06)),
  ];
}

/** The kitchen, facing +z: a counter with a two-ring gas stove, a big steel pot (degchi) and a stack of steel plates. */
export function kitchen(): Part[] {
  return [
    block(0.8, 0.3, 0.4, "cream", 0, 0, -0.1, 0.02),
    block(0.84, 0.03, 0.44, "concrete", 0, 0.3, -0.1, 0.008), // the counter top
    block(0.36, 0.05, 0.24, "steel-dark", -0.18, 0.33, -0.1, 0.01), // the stove
    ...[-0.27, -0.09].map((x) => move(prism(8, 0.05, 0.012, "timber"), x, 0.38, -0.1)),
    move(lathe([[0, 0], [0.1, 0], [0.12, 0.04], [0.12, 0.13], [0.1, 0.15], [0, 0.14]], 12, "steel"), -0.27, 0.39, -0.1), // the pot
    ...[0, 1, 2, 3, 4].map((i) => move(prism(12, 0.11, 0.012, "steel"), 0.22, 0.33 + i * 0.015, -0.1)), // plates
  ];
}

/** The teacher's seat, facing +z: a low white platform with a white cushion and a backrest, and no one on it. */
export function teachersSeatModern(): Part[] {
  return [
    block(0.56, 0.14, 0.46, "white", 0, 0, 0, 0.02),
    block(0.6, 0.03, 0.5, "pale-blue", 0, 0.14, 0, 0.008),
    move(lathe([[0.17, 0], [0.2, 0.04], [0.18, 0.09], [0, 0.1]], 10, "white"), 0, 0.17, 0),
    block(0.4, 0.2, 0.06, "white", 0, 0.17, -0.18, 0.02), // the backrest
  ];
}

/** A residence, 2 × 1 cells (half a cell towards +x): two rooms with their doors and a porch. */
export function residence(): Part[] {
  const ox = 0.5;
  return [
    ...building(1.8, 0.78, 0.65, ox, 0, "white", "mid-blue"),
    ...[0.05, 0.95].flatMap((x) => [block(0.2, 0.46, 0.04, "mid-blue", x, 0.1, 0.4, 0.01), ...window(x + 0.27, 0.36, 0.39, 0.16, 0.16)]),
    block(1.8, 0.05, 0.22, "concrete", ox, 0, 0.5, 0.015),
  ];
}

/** The gate: two white pillars and a deep-blue beam (walk through). */
export function centreGate(): Part[] {
  return [
    block(0.2, 1.1, 0.2, "white", -0.42, 0, 0, 0.03), block(0.2, 1.1, 0.2, "white", 0.42, 0, 0, 0.03),
    block(0.24, 0.06, 0.24, "pale-blue", -0.42, 1.04, 0, 0.015), block(0.24, 0.06, 0.24, "pale-blue", 0.42, 1.04, 0, 0.015),
    block(1.16, 0.16, 0.28, "deep-blue", 0, 1.1, 0, 0.03),
    block(1.2, 0.05, 0.32, "white", 0, 1.26, 0, 0.015),
  ];
}

/** A terrace wall: dry stone, with turf along its top. */
export function terraceWall(): Part[] {
  const stones = [[-0.3, 0.0], [0.15, 0.0], [0.4, 0.0], [-0.1, 0.13], [0.3, 0.13], [-0.38, 0.13], [0.0, 0.26], [-0.3, 0.26], [0.32, 0.26]];
  return [
    block(1, 0.36, 0.26, "rock-dark", 0, 0, 0, 0.02),
    ...stones.map(([x, y], i) => block(0.22 + (i % 3) * 0.04, 0.11, 0.04, i % 2 ? "rock" : "stone", x, y + 0.01, 0.13, 0.015)),
    block(1, 0.05, 0.3, "meadow", 0, 0.36, 0, 0.015),
  ];
}

/** Prayer flags strung between two poles: blue, white, red, green, yellow. */
export function prayerFlags(): Part[] {
  const colours: Colour[] = ["flag-blue", "white", "flag-red", "flag-green", "flag-yellow", "flag-blue", "white"];
  return [
    block(0.04, 1.15, 0.04, "timber", -0.45, 0, 0, 0.008), block(0.04, 1.15, 0.04, "timber", 0.45, 0, 0, 0.008),
    beam([-0.45, 1.1, 0], [0, 0.98, 0], 0.01, "cloth-cream"), beam([0, 0.98, 0], [0.45, 1.1, 0], 0.01, "cloth-cream"),
    ...colours.map((c, i) => {
      const x = -0.36 + i * 0.12;
      const y = 0.98 + Math.abs(x) * 0.27 - 0.13;
      return block(0.09, 0.12, 0.012, c, x, y, 0, 0.003);
    }),
  ];
}

/** A hill jeep (no make or badge): a green body, a canvas top, a spare wheel on the back. */
export function jeep(): Part[] {
  const wheels = [[-0.27, 0.28], [0.27, 0.28], [-0.27, -0.28], [0.27, -0.28]].map(([x, z]) => move(wheel(0.13, 0.08, "tyre", 10), x, 0, z));
  return [
    ...wheels,
    block(0.5, 0.22, 0.9, "jeep", 0, 0.12, 0, 0.03),
    block(0.46, 0.1, 0.3, "jeep", 0, 0.34, 0.27, 0.03), // the bonnet
    block(0.44, 0.04, 0.04, "steel", 0, 0.24, 0.46, 0.01), // the bumper
    ...[-0.17, 0.17].map((x) => block(0.07, 0.07, 0.02, "cream", x, 0.26, 0.455, 0.01)), // headlamps
    block(0.46, 0.18, 0.03, "glass", 0, 0.42, 0.1, 0.008), // the windscreen
    block(0.5, 0.28, 0.5, "cloth-khaki", 0, 0.34, -0.18, 0.04), // the canvas top
    move(turnY(wheel(0.12, 0.07, "tyre", 10), Math.PI / 2), 0, 0.16, -0.5),
  ];
}

/** A meditation cushion on its mat. */
export function cushion(): Part[] {
  return [block(0.5, 0.04, 0.5, "deep-blue", 0, 0, 0, 0.012), move(lathe([[0.15, 0], [0.18, 0.04], [0.16, 0.09], [0, 0.1]], 10, "mid-blue"), 0, 0.04, 0)];
}

/** A low dining table with steel plates (thalis) and cups. */
export function diningTable(): Part[] {
  const plates = [-0.24, 0.24].flatMap((x) => [-0.12, 0.12].flatMap((z) => [
    move(lathe([[0.09, 0], [0.1, 0.012], [0.1, 0.018]], 12, "steel"), x, 0.36, z),
    move(prism(8, 0.028, 0.05, "steel-dark", 0.032), x + 0.12 * Math.sign(x), 0.36, z),
  ]));
  return [
    block(0.85, 0.05, 0.5, "sal-light", 0, 0.31, 0, 0.015),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => block(0.05, 0.31, 0.05, "sal", x * 0.36, 0, z * 0.2, 0.01)),
    ...plates,
  ];
}
