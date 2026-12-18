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
 * Tracks held movement keys, ignoring keys typed into form fields.
 *
 * Arrow keys always walk. W/A/S/D are single-letter shortcuts, so they can be
 * turned off (WCAG 2.1.4): speech-input users can otherwise walk by accident.
 */
export class KeyboardInput {
  private readonly held = new Set<keyof DirectionKeys>();
  onKeyDown: () => void = () => {};
  letters = KeyboardInput.lettersPreferred();

  /** The remembered W/A/S/D choice for this browser (on unless turned off). */
  static lettersPreferred(storage: Pick<Storage, "getItem"> | null = safeStorage()): boolean {
    try {
      return storage?.getItem(LETTERS_KEY) !== "off";
    } catch {
      return true;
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

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
