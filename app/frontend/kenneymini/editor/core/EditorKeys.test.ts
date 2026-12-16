import { describe, expect, it } from "vitest";
import { editorAction } from "./EditorKeys";

describe("editorAction", () => {
  it("moves the cursor along the grid with arrows", () => {
    expect(editorAction({ key: "ArrowRight" })).toEqual({ type: "move", dx: 1, dz: 0 });
    expect(editorAction({ key: "ArrowUp" })).toEqual({ type: "move", dx: 0, dz: -1 });
  });

  it("applies, rotates, erases and cycles the palette", () => {
    expect(editorAction({ key: "Enter" })).toEqual({ type: "apply" });
    expect(editorAction({ key: "Enter", shiftKey: true })).toEqual({ type: "fill" });
    expect(editorAction({ key: " " })).toEqual({ type: "apply" });
    expect(editorAction({ key: "R" })).toEqual({ type: "rotate" });
    expect(editorAction({ key: "Delete" })).toEqual({ type: "erase" });
    expect(editorAction({ key: "]" })).toEqual({ type: "palette", delta: 1 });
  });

  it("undo, redo and save with Ctrl or Cmd", () => {
    expect(editorAction({ key: "z", ctrlKey: true })).toEqual({ type: "undo" });
    expect(editorAction({ key: "Z", ctrlKey: true, shiftKey: true })).toEqual({ type: "redo" });
    expect(editorAction({ key: "y", metaKey: true })).toEqual({ type: "redo" });
    expect(editorAction({ key: "s", ctrlKey: true })).toEqual({ type: "save" });
    expect(editorAction({ key: "r", ctrlKey: true })).toBeNull(); // leave browser shortcuts alone
    expect(editorAction({ key: "q" })).toBeNull();
  });
});
