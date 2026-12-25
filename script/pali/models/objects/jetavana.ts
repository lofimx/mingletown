// Jetavana, the monastery in the grove (pure): huts, the assembly hall, the
// bodhi tree and its stone railing, the meditation hall, the meditation pagoda (brick and
// lime plaster, no gilding) and its cells, robes drying, the wooden gong and
// an alms bowl. Doors towards +z.
import { beam, block, dome, hipRoof, lathe, move, prism, turnY, type Building, type Part } from "../geometry.ts";

/** A monk's hut (kuṭi): plastered walls on a brick plinth under a tiled roof. */
export function kuti(): Part[] {
  return [
    block(0.84, 0.12, 0.84, "brick", 0, 0, 0, 0.02),
    block(0.72, 0.5, 0.72, "plaster", 0, 0.12, 0, 0.03),
    block(0.22, 0.36, 0.04, "sal", 0, 0.12, 0.36, 0.015),
    block(0.1, 0.06, 0.12, "brick", 0, 0, 0.46, 0.015), // a step
    move(hipRoof(0.96, 0.96, 0.32, "terracotta"), 0, 0.62, 0),
  ];
}

/**
 * The assembly hall (upaṭṭhānasālā), 3 × 2 cells (drawn from its anchor,
 * half a cell towards +z): a brick plinth, timber pillars, low plastered
 * walls at the back and sides, the teacher's empty seat at the back, and a
 * broad tiled roof.
 */
export function assemblyHall(): Part[] {
  const w = 2.8, d = 1.8, oz = 0.5;
  const pillars = [-1.25, -0.42, 0.42, 1.25].flatMap((x) => [-0.78, 0.78].map((z) => block(0.1, 0.8, 0.1, "timber", x, 0.16, z + oz, 0.02)));
  return [
    block(w + 0.1, 0.16, d + 0.1, "brick", 0, 0, oz, 0.03),
    block(1.0, 0.08, 0.3, "brick", 0, 0, oz + d / 2 + 0.1, 0.02), // steps
    ...pillars,
    block(w - 0.1, 0.5, 0.1, "plaster", 0, 0.16, oz - 0.78, 0.02),
    block(0.1, 0.5, d - 0.1, "plaster", -1.3, 0.16, oz, 0.02), block(0.1, 0.5, d - 0.1, "plaster", 1.3, 0.16, oz, 0.02),
    ...seat(0, oz - 0.5),
    block(w + 0.1, 0.1, d + 0.1, "sal", 0, 0.96, oz, 0.02),
    move(hipRoof(w + 0.5, d + 0.5, 0.65, "terracotta"), 0, 1.04, oz),
    move(hipRoof(1.2, 0.3, 0.12, "brick"), 0, 1.66, oz),
  ];
}

/** The bodhi tree: a thick trunk on a brick platform, under a broad canopy of heart-shaped leaves. */
export function bodhiTree(): Part[] {
  return [
    prism(8, 0.34, 0.12, "brick"),
    move(prism(8, 0.36, 0.03, "plaster"), 0, 0.12, 0),
    move(prism(7, 0.17, 0.85, "bark", 0.12), 0, 0.12, 0),
    ...[0, 2.1, 4.2].map((a) => move(turnY(beam([0, 0.6, 0], [0.45, 0.95, 0], 0.08, "bark"), a), 0, 0, 0)),
    move(lathe([[0.6, 0], [1.05, 0.15], [1.12, 0.38], [0.92, 0.62], [0.45, 0.8], [0, 0.84]], 10, "leaf"), 0, 0.85, 0),
    move(lathe([[0.3, 0], [0.55, 0.12], [0.5, 0.3], [0, 0.4]], 9, "leaf-light"), 0.3, 1.5, -0.2),
    move(lathe([[0.25, 0], [0.45, 0.1], [0.4, 0.25], [0, 0.32]], 8, "leaf-light"), -0.45, 1.35, 0.35),
  ];
}

/** A length of stone railing (vedikā): posts, three cross-bars and a rounded coping. */
export function railing(): Part[] {
  const posts = [-0.42, 0, 0.42].map((x) => block(0.09, 0.5, 0.09, "stone", x, 0, 0, 0.02));
  const bars = [0.12, 0.24, 0.36].map((y) => block(1, 0.06, 0.05, "stone-light", 0, y, 0, 0.015));
  return [...posts, ...bars, block(1, 0.08, 0.12, "stone", 0, 0.5, 0, 0.03)];
}

/** The teacher's seat at (x, z), facing +z: a low plastered brick dais with a folded cloth on it, and no one on it. */
function seat(x = 0, z = 0): Part[] {
  return [
    block(0.5, 0.12, 0.4, "brick", x, 0, z, 0.02),
    block(0.44, 0.06, 0.34, "plaster", x, 0.12, z, 0.015),
    block(0.3, 0.03, 0.24, "saffron", x, 0.18, z, 0.008),
  ];
}

/**
 * The teacher's seat (āsana), empty, facing +z. Halls of the Buddha's time
 * had no image at the front, only the seat the teacher sat on.
 */
export function teachersSeat(): Part[] {
  return seat();
}

/** A brick footing y high under walls along x = ±X and z = ±Z, open inside. */
function footing(X: number, Z: number, y: number): Part[] {
  const w = 0.3;
  return [
    block(2 * X + w, y, w, "brick", 0, 0, -Z, 0.015), block(2 * X + w, y, w, "brick", 0, 0, Z, 0.015),
    block(w, y, 2 * Z, "brick", -X, 0, 0, 0.015), block(w, y, 2 * Z, "brick", X, 0, 0, 0.015),
  ];
}

/**
 * The meditation hall (padhānasālā), 7 × 5 cells round its anchor, walked
 * into through a door in the middle of its front (+z) wall. Its walls run
 * along the middle of its edge cells (which block), on a brick footing;
 * its floor is the map's ground, and the mats and the teacher's seat are
 * objects of their own.
 * The thatched roof is a node of its own, hidden while you're inside.
 */
export function meditationHall(): Building {
  const X = 3, Z = 2, h = 0.6, t = 0.14, door = 0.7, y = 0.06;
  const front = (X - door / 2);
  return {
    body: [
      ...footing(X, Z, y),
      block(2 * X + t, h, t, "plaster", 0, y, -Z, 0.02),
      block(t, h, 2 * Z, "plaster", -X, y, 0, 0.02), block(t, h, 2 * Z, "plaster", X, y, 0, 0.02),
      block(front, h, t, "plaster", -(door / 2 + front / 2), y, Z, 0.02), block(front, h, t, "plaster", door / 2 + front / 2, y, Z, 0.02),
      block(door + 0.2, 0.08, t + 0.02, "sal", 0, y + h - 0.08, Z, 0.01), // the lintel
      block(1.0, 0.05, 0.3, "brick", 0, 0, Z + 0.3, 0.015), // the step
      ...[-X, X].flatMap((x) => [-Z, Z].map((z) => block(0.2, h + 0.04, 0.2, "brick", x, y, z, 0.02))),
    ],
    roof: [
      block(2 * X + 0.3, 0.08, 2 * Z + 0.3, "sal", 0, y + h, 0, 0.02),
      move(hipRoof(2 * X + 0.8, 2 * Z + 0.8, 1.0, "thatch"), 0, y + h + 0.08, 0),
    ],
  };
}

/**
 * The meditation pagoda of the time of the Buddha, 3 × 3 cells: a stepped
 * octagonal brick mound, a plastered drum with four dark doorways into the
 * central chamber, a low dome and a plain stone finial. No gilding.
 */
export function pagoda(): Part[] {
  const doors = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2;
    return move(turnY(block(0.26, 0.42, 0.06, "timber", 0, 0, 0, 0.01), a), Math.sin(a) * 0.98, 0.42, Math.cos(a) * 0.98);
  });
  return [
    prism(8, 1.45, 0.22, "brick", 1.45, { phase: Math.PI / 8 }),
    move(prism(8, 1.25, 0.2, "terracotta", 1.25, { phase: Math.PI / 8 }), 0, 0.22, 0),
    move(prism(8, 1.0, 0.5, "plaster", 1.0, { phase: Math.PI / 8 }), 0, 0.42, 0),
    ...doors,
    move(prism(8, 1.05, 0.06, "terracotta", 1.05, { phase: Math.PI / 8 }), 0, 0.92, 0),
    move(dome(0.88, 0.62, "plaster", 12, 4), 0, 0.98, 0),
    move(prism(8, 0.12, 0.14, "stone"), 0, 1.58, 0),
    move(lathe([[0.1, 0], [0.13, 0.08], [0.06, 0.22], [0, 0.3]], 8, "stone-light"), 0, 1.72, 0),
  ];
}

/** A meditation cell: three plastered brick walls open towards +z, roofless, with a mat to sit on. */
export function cell(): Part[] {
  return [
    block(0.94, 0.06, 0.94, "brick", 0, 0, 0, 0.015),
    block(0.94, 0.62, 0.1, "plaster", 0, 0.06, -0.42, 0.02),
    block(0.1, 0.62, 0.94, "plaster", -0.42, 0.06, 0, 0.02),
    block(0.1, 0.62, 0.94, "plaster", 0.42, 0.06, 0, 0.02),
    block(0.98, 0.05, 0.14, "terracotta", 0, 0.68, -0.42, 0.015),
    block(0.14, 0.05, 0.98, "terracotta", -0.42, 0.68, 0, 0.015),
    block(0.14, 0.05, 0.98, "terracotta", 0.42, 0.68, 0, 0.015),
    block(0.36, 0.02, 0.36, "straw", 0, 0.06, -0.12, 0.006),
  ];
}

/** Robes drying on a line between two posts. */
export function robesLine(): Part[] {
  return [
    block(0.05, 0.75, 0.05, "sal", -0.44, 0, 0, 0.012), block(0.05, 0.75, 0.05, "sal", 0.44, 0, 0, 0.012),
    block(0.9, 0.012, 0.012, "timber", 0, 0.68, 0, 0),
    block(0.34, 0.4, 0.03, "saffron", -0.2, 0.28, 0, 0.01),
    block(0.3, 0.34, 0.03, "robe-brown", 0.2, 0.34, 0, 0.01),
    block(0.36, 0.05, 0.05, "saffron-light", -0.2, 0.64, 0, 0.012),
  ];
}

/** The wooden gong (gaṇḍī): a hanging beam in a frame, and its mallet. */
export function gong(): Part[] {
  return [
    block(0.06, 0.75, 0.06, "sal", -0.36, 0, 0, 0.015), block(0.06, 0.75, 0.06, "sal", 0.36, 0, 0, 0.015),
    block(0.84, 0.06, 0.08, "sal", 0, 0.72, 0, 0.015),
    ...[-0.2, 0.2].map((x) => block(0.012, 0.18, 0.012, "straw", x, 0.54, 0, 0)),
    block(0.5, 0.09, 0.09, "timber", 0, 0.47, 0, 0.02),
    beam([0.2, 0.02, 0.18], [0.38, 0.03, 0.34], 0.025, "sal-light"),
    move(prism(6, 0.035, 0.07, "sal"), 0.39, 0.0, 0.35),
  ];
}

/** An alms bowl (patta) on its ring stand. */
export function almsBowl(): Part[] {
  return [
    prism(10, 0.1, 0.04, "sal"),
    move(lathe([[0.04, 0], [0.12, 0.03], [0.15, 0.08], [0.14, 0.13], [0.11, 0.15]], 12, "timber"), 0, 0.04, 0),
    move(dome(0.11, 0.04, "steel-dark", 12, 2), 0, 0.19, 0),
  ];
}
