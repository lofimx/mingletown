import { describe, expect, it } from "vitest";
import { Palette } from "./Palette";

const palette = new Palette([
  { pack: "skate", model: "floor-concrete", label: "Floor concrete", kind: "floor", blocks: false },
  { pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false },
  { pack: "shop", model: "wall", label: "Wall", kind: "object", blocks: true },
  { pack: "forest", model: "plant", label: "Plant", kind: "object", blocks: false },
]);

describe("Palette", () => {
  it("filters by kind, pack and search text", () => {
    expect(palette.filter("floor", null).map((e) => e.model)).toEqual(["floor-concrete", "floor-wood"]);
    expect(palette.filter("object", "shop").map((e) => e.model)).toEqual(["wall"]);
    expect(palette.filter("object", null, "PLA").map((e) => e.model)).toEqual(["plant"]);
    expect(palette.packs("object")).toEqual(["shop", "forest"]);
  });

  it("labels models with their pack", () => {
    expect(palette.labelOf({ pack: "shop", model: "wall" })).toBe("Wall (Shop)");
    expect(palette.labelOf({ pack: "x", model: "y" })).toBe("y (x)");
  });
});
