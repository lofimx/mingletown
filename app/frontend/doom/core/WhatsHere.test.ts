import { describe, expect, it } from "vitest";
import { facingTowards, whatsHere } from "./WhatsHere";

describe("whatsHere", () => {
  // Facing east (+x): facing = π/2, as Movement.facingFor makes it.
  const east = Math.PI / 2;

  it("says how far and which way, nearest first", () => {
    const said = whatsHere({ x: 0, z: 0 }, east, [
      { name: "Robin", at: { x: 3, z: 0 } },
      { name: "A safe", at: { x: 0, z: 2 } }, // south: on your right when facing east
      { name: "Sam", at: { x: -1, z: 0 } },
      { name: "A plant", at: { x: 0, z: -4 } },
    ]);
    expect(said.map((s) => s.words)).toEqual([
      "Sam, 1 step behind you", "A safe, 2 steps to your right", "Robin, 3 steps ahead", "A plant, 4 steps to your left",
    ]);
  });

  it("says when something's right here, and gives the facing to turn towards it", () => {
    expect(whatsHere({ x: 1, z: 1 }, 0, [{ name: "A drawer", at: { x: 1, z: 1 } }])[0].words).toBe("A drawer, right here");
    expect(facingTowards({ x: 0, z: 0 }, { x: 5, z: 0 })).toBeCloseTo(east);
  });
});
