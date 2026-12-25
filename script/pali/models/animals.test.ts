import { describe, expect, it } from "vitest";
import { ANIMALS } from "./animals.ts";
import { bounds, move, type Part } from "./geometry.ts";
import type { RigNode } from "./glb.ts";

/** Every part of a rig at rest, in the rig's own space. */
function placed(node: RigNode, x = 0, y = 0, z = 0): Part[] {
  const [dx, dy, dz] = node.at ?? [0, 0, 0];
  const [nx, ny, nz] = [x + dx, y + dy, z + dz];
  return [...node.parts.map((p) => move(p, nx, ny, nz)), ...(node.children ?? []).flatMap((c) => placed(c, nx, ny, nz))];
}

function names(node: RigNode): string[] {
  return [node.name, ...(node.children ?? []).flatMap(names)];
}

describe("animals", () => {
  it.each(Object.keys(ANIMALS))("%s stands on the ground, faces +z, and its clips drive its own nodes", (name) => {
    const { rig, clips } = ANIMALS[name]();
    const [min, max] = bounds(placed(rig));
    expect(min[1]).toBeCloseTo(0, 2);
    expect(max[2]).toBeGreaterThan(-min[2]); // the head end is further forward than the tail end is back
    const nodes = new Set(names(rig));
    expect(clips.map((c) => c.name)).toEqual(["idle", "walk", "graze"]);
    for (const clip of clips) for (const t of clip.tracks) expect(nodes).toContain(t.node);
  });

  it("are the right sizes beside a person (about 0.7 tall, big-headed): a crow, a dog, a goat, a cow", () => {
    const height = (n: string) => bounds(placed(ANIMALS[n]().rig))[1][1];
    expect(height("crow")).toBeLessThan(height("dog"));
    expect(height("dog")).toBeLessThan(height("goat"));
    expect(height("goat")).toBeLessThan(height("cow"));
    expect(height("cow")).toBeLessThan(0.8);
  });
});
