import { describe, expect, it } from "vitest";
import { meditateChoices, meditationPlaces, nearestWay } from "./Meditation";

const SINERU = { to: "sineru", label: "Dhamma Sineru, today", flag: null };
const SUTTAMA = { to: "suttama", label: "Dhamma Suttama, Québec", flag: "quebec" as const };

const USABLES = [
  { kind: "meditate", x: 14, z: 5, name: "meditation cell", travel: [SINERU] },
  { kind: "meditate", x: 19, z: 7, name: "meditation cell", travel: [SINERU] },
  { kind: "meditate", x: 8, z: 4, name: "bodhi tree" },
  { kind: "npc", x: 6, z: 13 },
  { kind: "meditate", x: 1.5, z: 2 },
];

describe("meditation", () => {
  it("finds the places to meditate, and where each can take you", () => {
    const places = meditationPlaces(USABLES);
    expect(places.map((p) => [p.x, p.z, p.travel.map((t) => t.to)])).toEqual([[14, 5, ["sineru"]], [19, 7, ["sineru"]], [8, 4, []]]);
    expect(meditationPlaces("nope")).toEqual([]);
  });

  it("offers to keep sitting, to open your eyes elsewhere where you can, and to get up", () => {
    expect(meditateChoices([]).choices.map((c) => c.choice.kind)).toEqual(["stay", "rise"]);
    expect(meditateChoices([SINERU])).toEqual({
      choices: [
        { choice: { kind: "stay" }, label: "Keep sitting" },
        { choice: { kind: "travel", to: "sineru" }, label: "Open your eyes at Dhamma Sineru, today" },
        { choice: { kind: "rise" }, label: "Get up" },
      ],
      journeys: [],
    });
  });

  it("offers journeys to other countries by their flags, apart", () => {
    const { choices, journeys } = meditateChoices([SUTTAMA, { to: "adicca", label: "Dhamma Adicca, Japan", flag: "japan" }]);
    expect(choices.map((c) => c.choice.kind)).toEqual(["stay", "rise"]);
    expect(journeys).toEqual([
      { to: "suttama", flag: "quebec", name: "Québec", fullName: "Québec: Dhamma Suttama" },
      { to: "adicca", flag: "japan", name: "Japan", fullName: "Japan: Dhamma Adicca" },
    ]);
  });

  it("leaves out ways it can't read", () => {
    expect(meditationPlaces([{ kind: "meditate", x: 1, z: 1, travel: [SUTTAMA, { to: "x" }, null, { ...SUTTAMA, flag: "mars" }] }])[0].travel).toEqual([SUTTAMA, { ...SUTTAMA, flag: null }]);
  });

  it("the nearest way to another time", () => {
    const places = meditationPlaces(USABLES);
    expect(nearestWay(places, "sineru", { x: 20, z: 9 })).toMatchObject({ x: 19, z: 7 });
    expect(nearestWay(places, "sineru", { x: 2, z: 8 })).toMatchObject({ x: 14, z: 5 });
    expect(nearestWay(places, "village", { x: 2, z: 8 })).toBeNull();
  });
});
