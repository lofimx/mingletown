import { describe, expect, it } from "vitest";
import { depthOrder, drawOrder } from "./DepthOrder";

describe("depthOrder", () => {
  it("draws further-north things first, so you walk behind trees", () => {
    const tree = { name: "tree", z: 5 };
    const north = { name: "north", z: 4.6 };
    const south = { name: "south", z: 5.4 };
    expect(depthOrder([tree], [south, north]).map((d) => d.name)).toEqual(["north", "tree", "south"]);
  });

  it("puts people in front of objects on the same row, and keeps objects' own order", () => {
    const floor = { name: "stool", z: 2 };
    const table = { name: "table", z: 2 };
    const you = { name: "you", z: 2 };
    expect(depthOrder([floor, table], [you]).map((d) => d.name)).toEqual(["stool", "table", "you"]);
  });
});

describe("drawOrder", () => {
  it("draws flat objects under everyone and overhead objects over everyone, whatever their row", () => {
    const flowers = { name: "flowers", z: 5, layer: "flat" as const };
    const tree = { name: "tree", z: 5, layer: "standing" as const };
    const arch = { name: "arch", z: 3, layer: "overhead" as const };
    const north = { name: "north", z: 4.6 }; // walking south onto the flowers' row
    const under = { name: "under", z: 3.2 }; // in the archway
    const order = drawOrder([arch, tree, flowers], [north, under]).map((d) => d.name);
    expect(order).toEqual(["flowers", "under", "north", "tree", "arch"]);
  });
});
