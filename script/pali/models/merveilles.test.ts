import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import merveilles from "../../../app/frontend/pali/core/merveilles.json";
import { bounds, move, type Part } from "./geometry.ts";
import type { RigNode } from "./glb.ts";
import { LOOKS, MERVEILLES } from "./merveilles.ts";

const all = (n: RigNode): Part[] => [...n.parts, ...(n.children ?? []).flatMap(all)].map((p) => move(p, ...(n.at ?? [0, 0, 0] as const)));

describe("merveilles", () => {
  it("has a body for each of the fifty, and for no other", () => {
    expect(Object.keys(merveilles)).toHaveLength(50);
    expect(Object.keys(MERVEILLES).sort()).toEqual(Object.keys(merveilles).sort());
  });

  it("no two look alike", () => {
    expect(new Set(Object.values(LOOKS).map((look) => JSON.stringify(look))).size).toBe(50);
  });

  it.each(Object.keys(MERVEILLES))("%s is small and round, and stands on the ground or just over it", (key) => {
    const { rig, clips } = MERVEILLES[key]();
    const [min, max] = bounds(all(rig));
    expect(min[1]).toBeGreaterThan(-0.03);
    expect(min[1]).toBeLessThan(0.2);
    expect(max[1]).toBeLessThan(0.85);
    expect(max[0] - min[0]).toBeLessThan(0.95);
    expect(clips.map((c) => c.name)).toEqual(["idle", "walk", "emote-yes"]);
    const names = new Set<string>();
    const walk = (n: RigNode): void => { names.add(n.name); n.children?.forEach(walk); };
    walk(rig);
    for (const track of clips.flatMap((c) => c.tracks)) expect(names.has(track.node), `${key}: ${track.node}`).toBe(true);
  });

  it("is built, with a picture", () => {
    for (const key of Object.keys(MERVEILLES)) {
      expect(existsSync(`public/pali/assets/merveilles/${key}.png`), key).toBe(true);
      expect(readFileSync(`public/pali/assets/merveilles/${key}.glb`).toString("latin1")).toContain('"walk"');
    }
  });
});
