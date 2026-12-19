import { keyLabel } from "../input/ActionKeys";
import type { Announcer } from "../ui/Announcer";
import { pickUsable } from "./ActionTarget";
import { OpenContainers } from "./OpenContainers";
import type { Vec2 } from "./types";
import { actionWords, foundWords, type MapUsable } from "./Usables";

const MESSAGE_MS = 3500;

/**
 * The action button's shell, shared by the worlds: picks what you'd use from
 * where you stand and face, shows it in a prompt at the bottom of the screen
 * (a button, for touch and mice) and tells screen readers, sends `use`, and
 * keeps track of open containers from the map channel's `opened`,
 * `containers` and `found` messages. The world draws the result; signs open
 * in a SignDialog.
 */
export class ActionButton {
  readonly element: HTMLButtonElement;
  /** A container opened (for anyone): the world draws it open. */
  onOpened: (usable: MapUsable) => void = () => {};
  /** You found coins: the world shows one rising from the container. */
  onCoins: (usable: MapUsable, coins: number) => void = () => {};

  private usables: readonly MapUsable[] = [];
  private open = OpenContainers.none;
  private target: MapUsable | null = null;
  private message: string | null = null;
  private messageTimer = 0;

  constructor(
    host: HTMLElement,
    private readonly announcer: Announcer,
    private readonly perform: (action: string, data: Record<string, unknown>) => void,
    private readonly lettersOn: () => boolean,
  ) {
    this.element = document.createElement("button");
    this.element.type = "button";
    this.element.className = "mt-action-prompt";
    this.element.dataset.testid = "action-prompt";
    this.element.hidden = true;
    // Clicking it uses the thing without taking focus from the world.
    this.element.addEventListener("pointerdown", (e) => e.preventDefault());
    this.element.addEventListener("click", () => this.use());
    host.append(this.element);
  }

  setUsables(usables: readonly MapUsable[]): void {
    this.usables = usables;
    this.target = null;
    this.render();
  }

  /** Everything on the map the button can use. */
  all(): readonly MapUsable[] {
    return this.usables;
  }

  /** Whether the container at x, z is open (the world draws it so). */
  isOpen(x: number, z: number, now = Date.now()): boolean {
    return this.open.isOpen(x, z, now);
  }

  /** Each frame: what would you use from here? */
  update(position: Vec2, facing: number, now = Date.now()): void {
    const closed = this.open.closedBy(now);
    if (closed !== this.open) this.open = closed;
    const candidates = this.usables.filter((u) => u.kind === "sign" || !this.open.isOpen(u.x, u.z, now));
    const next = pickUsable(position, facing, candidates);
    if (next === this.target) return;
    this.target = next;
    this.render();
    if (next && !this.message) this.announcer.say(`${keyLabel("use", this.lettersOn())}: ${actionWords(next)}.`);
  }

  /** The action key or the prompt: use what's in front of you. */
  use(): void {
    const target = this.target;
    if (target) this.useAt(target);
    else this.announcer.say("There's nothing here to use.");
  }

  /**
   * Uses +usable+ (clicked, and walked up to): the server checks it's in
   * reach, and answers with what was in a container or what a sign says.
   */
  useAt(usable: MapUsable): void {
    this.perform("use", { x: usable.x, z: usable.z });
  }

  /** The usable on cell x, z, if any (what a click on that cell would use). */
  at(x: number, z: number): MapUsable | undefined {
    return this.usables.find((u) => u.x === x && u.z === z);
  }

  /** Handles the map channel's action messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "opened":
        this.opened(msg.x as number, msg.z as number, msg.closes_at as number);
        return true;
      case "containers":
        for (const c of (msg.open as { x: number; z: number; closes_at: number }[]) ?? []) this.opened(c.x, c.z, c.closes_at);
        return true;
      case "found": {
        const usable = this.at(msg.x as number, msg.z as number);
        const found = { opened: msg.opened === true, coins: Number(msg.coins) || 0, kept: msg.kept === true };
        if (usable && found.coins > 0) this.onCoins(usable, found.coins);
        this.say(foundWords(found, usable?.name ?? "container"));
        return true;
      }
    }
    return false;
  }

  private opened(x: number, z: number, closesAt: number): void {
    this.open = this.open.opened(x, z, closesAt);
    const usable = this.at(x, z);
    if (usable) this.onOpened(usable);
  }

  /** Shows +text+ in the prompt for a few seconds, and says it. */
  private say(text: string): void {
    this.message = text;
    this.announcer.say(text);
    window.clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => {
      this.message = null;
      this.render();
    }, MESSAGE_MS);
    this.render();
  }

  private render(): void {
    const el = this.element;
    el.hidden = !this.message && !this.target;
    el.disabled = !this.target;
    el.classList.toggle("mt-action-prompt--message", !!this.message);
    if (this.message) {
      el.replaceChildren(this.message);
      return;
    }
    if (!this.target) return;
    const key = document.createElement("kbd");
    key.textContent = keyLabel("use", this.lettersOn());
    const words = actionWords(this.target);
    el.replaceChildren(key, ` ${words.charAt(0).toUpperCase()}${words.slice(1)}`);
  }
}
