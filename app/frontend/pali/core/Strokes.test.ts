import { describe, expect, it } from "vitest";
import { Strokes } from "./Strokes";

describe("strokes", () => {
  it("grow from where they began, stay on the paper, and are undone one line at a time", () => {
    const one = Strokes.none.begin("#000", 0.01, 0.5, 0.5).to(0.6, 0.5).to(0.6001, 0.5).to(1.4, -1);
    expect(one.all[0].points).toEqual([[0.5, 0.5], [0.6, 0.5], [1, 0]]);
    const two = one.begin("#f00", 0.02, 0, 0);
    expect(two.all.map((s) => s.colour)).toEqual(["#000", "#f00"]);
    expect(two.undo().all).toEqual(one.all);
    expect(one.undo().empty).toBe(true);
    expect(Strokes.none.undo().to(1, 1).empty).toBe(true);
  });
});
