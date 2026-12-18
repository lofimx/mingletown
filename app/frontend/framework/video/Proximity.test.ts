import { describe, expect, it } from "vitest";
import { nearbyPlayers } from "./Proximity";
import { Roster } from "../grid/Roster";

const at = (username: string, x: number) => ({ username, character: "c", x, z: 0, facing: 0 });

describe("nearbyPlayers", () => {
  const roster = Roster.of([at("me", 0), at("Close", 2), at("Edge", 3.5), at("Far", 9)]);

  it("connects to players within the enter distance, never to yourself", () => {
    expect([...nearbyPlayers({ x: 0, z: 0 }, "Me", roster, new Set())]).toEqual(["close"]);
  });

  it("keeps existing connections until the exit distance (hysteresis)", () => {
    expect([...nearbyPlayers({ x: 0, z: 0 }, "me", roster, new Set(["edge"]))].sort()).toEqual(["close", "edge"]);
  });

  it("drops connections beyond the exit distance", () => {
    expect(nearbyPlayers({ x: 0, z: 0 }, "me", roster, new Set(["far"])).has("far")).toBe(false);
  });
});
