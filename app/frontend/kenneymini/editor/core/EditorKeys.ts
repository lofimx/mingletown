/** What a key press means in the editor (when the map canvas has focus). */
export type EditorAction =
  | { type: "move"; dx: number; dz: number }
  | { type: "apply" }
  | { type: "fill" }
  | { type: "rotate" }
  | { type: "erase" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "save" }
  | { type: "palette"; delta: number };

export interface KeyLike {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
}

/**
 * Arrows move the cell cursor along the grid's axes as they look on screen with
 * the isometric camera: Right = +x (down-right), Left = −x (up-left),
 * Up = −z (up-right), Down = +z (down-left). The cursor position is announced,
 * so coordinates are always clear.
 */
export function editorAction(e: KeyLike): EditorAction | null {
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mod) {
    if (k === "z") return { type: e.shiftKey ? "redo" : "undo" };
    if (k === "y") return { type: "redo" };
    if (k === "s") return { type: "save" };
    return null;
  }
  switch (k) {
    case "ArrowRight": return { type: "move", dx: 1, dz: 0 };
    case "ArrowLeft": return { type: "move", dx: -1, dz: 0 };
    case "ArrowUp": return { type: "move", dx: 0, dz: -1 };
    case "ArrowDown": return { type: "move", dx: 0, dz: 1 };
    case "Enter": return { type: e.shiftKey ? "fill" : "apply" };
    case " ": return { type: "apply" };
    case "r": return { type: "rotate" };
    case "Delete":
    case "Backspace": return { type: "erase" };
    case "[": return { type: "palette", delta: -1 };
    case "]": return { type: "palette", delta: 1 };
    default: return null;
  }
}
