import type { Gift, Journey, Toggle } from "./core/Journey";

export type Button = Toggle | Gift | "exit";

const TOGGLES: readonly Toggle[] = ["reclined", "slow", "fast"];
const GIFTS: readonly Gift[] = ["meal", "snack", "merveille"];

/**
 * The ride's remote (its markup is the page's, rides/show): big pictures to
 * press. Toggles light up; what can't be had now is dimmed, and its name
 * says why, but it can still be reached and pressed. While you sleep
 * there's only Wake up.
 */
export class Remote {
  private readonly buttons: ReadonlyMap<string, HTMLButtonElement>;
  private readonly awake: HTMLElement;
  private readonly sleeping: HTMLElement;
  private readonly way: HTMLProgressElement;

  constructor(private readonly root: HTMLElement, onPress: (button: Button) => void) {
    this.buttons = new Map([...root.querySelectorAll<HTMLButtonElement>("[data-press]")].map((b) => [b.dataset.press!, b]));
    this.awake = root.querySelector<HTMLElement>("[data-awake]")!;
    this.sleeping = root.querySelector<HTMLElement>("[data-sleeping]")!;
    this.way = root.querySelector("progress")!;
    for (const [name, b] of this.buttons) b.addEventListener("click", () => onPress(name === "wake" ? "asleep" : (name as Button)));
  }

  show(journey: Journey): void {
    this.awake.hidden = journey.asleep;
    this.sleeping.hidden = !journey.asleep;
    this.root.dataset.asleep = String(journey.asleep);
    const percent = Math.floor(journey.progress * 100);
    if (this.way.value !== percent) {
      this.way.value = percent;
      this.way.style.setProperty("--way", `${percent}%`);
    }
    for (const toggle of TOGGLES) set(this.buttons.get(toggle)!, "aria-pressed", String(journey.isOn(toggle)));
    for (const gift of GIFTS) {
      const b = this.buttons.get(gift)!, why = journey.refusal(gift);
      set(b, "aria-disabled", String(why !== null));
      set(b, "data-why", why ?? "");
      const name = b.dataset.name! + (why === "early" ? " (from halfway)" : why === "had" ? " (you've had this trip's)" : "");
      set(b, "aria-label", name);
      set(b, "data-tooltip", name);
    }
  }

  focus(button: Button | "wake"): void {
    this.buttons.get(button)?.focus();
  }
}

/** Only when it changes: this runs every frame. */
function set(element: HTMLElement, attribute: string, value: string): void {
  if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
}
