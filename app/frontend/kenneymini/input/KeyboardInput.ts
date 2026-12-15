import type { DirectionKeys } from "../core/ScreenDirection";

const KEYS: Record<string, keyof DirectionKeys> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

/** Tracks held movement keys, ignoring keys typed into form fields. */
export class KeyboardInput {
  private readonly held = new Set<keyof DirectionKeys>();
  onKeyDown: () => void = () => {};

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => {
      const dir = KEYS[e.code];
      if (!dir || isTyping(e.target)) return;
      e.preventDefault();
      this.held.add(dir);
      this.onKeyDown();
    });
    target.addEventListener("keyup", (e) => {
      const dir = KEYS[e.code];
      if (dir) this.held.delete(dir);
    });
    target.addEventListener("blur", () => this.held.clear());
  }

  get keys(): DirectionKeys {
    return {
      up: this.held.has("up"),
      down: this.held.has("down"),
      left: this.held.has("left"),
      right: this.held.has("right"),
    };
  }
}

/** Keys belong to form fields, dialogs, the menu and the chat panel, not to walking. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return target.closest("[data-captures-keys], dialog") !== null;
}
