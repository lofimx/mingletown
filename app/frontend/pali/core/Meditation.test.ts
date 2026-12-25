import { describe, expect, it } from "vitest";
import { meditateChoices, meditationPlaces, nearestWay } from "./Meditation";

const USABLES = [
  { kind: "meditate", x: 14, z: 5, name: "meditation cell", travel: { to: "sineru", label: "Dhamma Sineru, today" } },
  { kind: "meditate", x: 19, z: 7, name: "meditation cell", travel: { to: "sineru", label: "Dhamma Sineru, today" } },
  { kind: "meditate", x: 8, z: 4, name: "bodhi tree" },
  { kind: "npc", x: 6, z: 13 },
  { kind: "meditate", x: 1.5, z: 2 },
];

describe("meditation", () => {
  it("finds the places to meditate, and where each can take you", () => {
    const places = meditationPlaces(USABLES);
    expect(places.map((p) => [p.x, p.z, p.travel?.to ?? null])).toEqual([[14, 5, "sineru"], [19, 7, "sineru"], [8, 4, null]]);
    expect(meditationPlaces("nope")).toEqual([]);
  });

  it("offers to keep sitting, to open your eyes elsewhere where you can, and to get up", () => {
    expect(meditateChoices(null).map((c) => c.choice)).toEqual(["stay", "rise"]);
    expect(meditateChoices({ to: "sineru", label: "Dhamma Sineru, today" })).toEqual([
      { choice: "stay", label: "Keep sitting" },
      { choice: "travel", label: "Open your eyes at Dhamma Sineru, today" },
      { choice: "rise", label: "Get up" },
    ]);
  });

  it("the nearest way to another time", () => {
    const places = meditationPlaces(USABLES);
    expect(nearestWay(places, "sineru", { x: 20, z: 9 })).toMatchObject({ x: 19, z: 7 });
    expect(nearestWay(places, "sineru", { x: 2, z: 8 })).toMatchObject({ x: 14, z: 5 });
    expect(nearestWay(places, "village", { x: 2, z: 8 })).toBeNull();
  });
});
