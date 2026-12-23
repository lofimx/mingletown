import { type Action, actionFor } from "./ActionKeys";

/** Which direction keys are held. Each world turns these into a direction on its grid. */
export interface DirectionKeys {
  readonly up: boolean;
  readonly down: boolean;
  readonly left: boolean;
  readonly right: boolean;
}

const KEYS: Record<string, keyof DirectionKeys> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

// One switch for every world (Settings → "Walk with W A S D keys"); the key predates the second world.
const LETTERS_KEY = "km.letterKeys";

/**
 * Tracks held movement keys, ignoring keys typed into form fields, and reports
 * the action keys (ActionKeys: use and attack).
 *
 * Arrow keys always walk. W/A/S/D are single-letter shortcuts, so they're off
 * until turned on in Settings (WCAG 2.1.4): speech-input users could
 * otherwise walk by accident.
 * Action keys only act when the world itself (`[data-action-keys]`) or nothing
 * has focus, so Space never fights a focused button or link.
 */
export class KeyboardInput {
  private readonly held = new Set<keyof DirectionKeys>();
  onKeyDown: () => void = () => {};
  onAction: (action: Action) => void = () => {};
  letters = KeyboardInput.lettersPreferred();

  /** The remembered W/A/S/D choice for this browser (off unless turned on: Steven, 2026-12-22). */
  static lettersPreferred(storage: Pick<Storage, "getItem"> | null = safeStorage()): boolean {
    try {
      return storage?.getItem(LETTERS_KEY) === "on";
    } catch {
      return false;
    }
  }

  /** Remembers the W/A/S/D choice for this browser (the switch on the Settings page). */
  static saveLetters(on: boolean, storage: Pick<Storage, "setItem"> | null = safeStorage()): void {
    try {
      storage?.setItem(LETTERS_KEY, on ? "on" : "off");
    } catch {
      // Private mode or blocked storage: the choice isn't remembered.
    }
  }

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => {
      const action = actionFor(e.code, this.letters);
      if (action && isWorldFocus(e.target)) {
        e.preventDefault();
        if (!e.repeat) this.onAction(action);
        return;
      }
      const dir = KEYS[e.code];
      if (!dir || isTyping(e.target)) return;
      if (!this.letters && e.code.startsWith("Key")) return;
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

/** The world element itself, or nothing in particular (the page). */
function isWorldFocus(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  return target === document.body || target === document.documentElement || target.closest("[data-action-keys]") !== null;
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
