import { describe, expect, it } from "vitest";
import { History } from "./History";

describe("History", () => {
  it("undoes and redoes, and a new change clears redo", () => {
    let h = History.start("a").push("b").push("c");
    h = h.undo();
    expect(h.current).toBe("b");
    h = h.undo();
    expect([h.current, h.canUndo, h.canRedo]).toEqual(["a", false, true]);
    h = h.redo();
    expect(h.current).toBe("b");
    h = h.push("d");
    expect([h.current, h.canRedo]).toEqual(["d", false]);
  });

  it("ignores pushing the current state", () => {
    const h = History.start("a");
    expect(h.push("a")).toBe(h);
  });

  it("tracks unsaved changes, including undoing back to the saved state", () => {
    let h = History.start("a");
    expect(h.dirty).toBe(false);
    h = h.push("b");
    expect(h.dirty).toBe(true);
    h = h.markSaved();
    expect(h.dirty).toBe(false);
    h = h.undo();
    expect(h.dirty).toBe(true);
    h = h.redo();
    expect(h.dirty).toBe(false);
  });

  it("keeps a bounded past", () => {
    let h = History.start(0, 3);
    for (let i = 1; i <= 10; i++) h = h.push(i);
    let undos = 0;
    while (h.canUndo) {
      h = h.undo();
      undos++;
    }
    expect([undos, h.current]).toEqual([3, 7]);
  });
});
