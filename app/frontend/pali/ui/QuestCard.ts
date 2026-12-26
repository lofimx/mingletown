import type { Item } from "../core/Items";
import { itemPhrase } from "../core/Items";

const SHOWN_MS = 6000;
const STEP_MS = 4500;

/**
 * A quest finished: a card in the middle of the world, holding up what it
 * was all about (its trophies), or a star. A step of one: a smaller card,
 * its stars so far, and who or what is next. It never takes focus: it's a
 * picture of what the announcer says (celebrated), goes by itself, and
 * closes sooner with Escape or a click.
 */
export class QuestCard {
  readonly element: HTMLElement;
  private readonly things: HTMLElement;
  private readonly title: HTMLElement;
  private readonly words: HTMLElement;
  private timer = 0;

  constructor(host: HTMLElement, private readonly assetsUrl: string) {
    this.element = document.createElement("div");
    this.element.className = "pl-quest";
    this.element.dataset.testid = "quest-card";
    this.element.setAttribute("aria-hidden", "true"); // said by the announcer
    this.element.hidden = true;
    this.element.popover = "manual"; // above an open conversation
    this.things = Object.assign(document.createElement("div"), { className: "pl-quest__things" });
    this.title = Object.assign(document.createElement("p"), { className: "pl-quest__title" });
    this.words = Object.assign(document.createElement("p"), { className: "pl-quest__words" });
    this.element.append(this.things, this.title, this.words);
    this.element.addEventListener("click", () => this.hide());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.element.hidden) this.hide();
    });
    host.append(this.element);
  }

  /** A step done: its stars, and what's next (pictures under the assets URL, and a hint in the place's words or English). */
  step([done, of]: readonly [number, number], pictures: readonly string[], hint: Node[]): void {
    const stars = document.createElement("span");
    stars.className = "pl-quest__stars";
    stars.append(...Array.from({ length: of }, (_, i) => Object.assign(document.createElement("span"), { textContent: i < done ? "★" : "☆", className: i === done - 1 ? "pl-quest__new" : "" })));
    this.title.replaceChildren(stars);
    this.words.replaceChildren(...hint);
    this.present(pictures, 72, STEP_MS, true);
  }

  show(name: string, trophies: readonly Item[], coins: number): void {
    this.title.textContent = name;
    this.words.textContent = celebrated(name, trophies, coins).replace(`Quest finished: ${name}. `, "");
    this.present(trophies.map((item) => item.picture), 96, SHOWN_MS, false);
    if (trophies.length === 0) this.things.replaceChildren(Object.assign(document.createElement("span"), { className: "pl-quest__star", textContent: "★" }));
  }

  private present(pictures: readonly string[], size: number, forMs: number, step: boolean): void {
    this.element.classList.toggle("pl-quest--step", step);
    this.things.replaceChildren(...pictures.map((src) => {
      const img = document.createElement("img");
      img.src = `${this.assetsUrl}/${src}`;
      img.alt = "";
      img.width = img.height = size;
      return img;
    }));
    this.element.hidden = false;
    this.element.showPopover?.();
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), forMs);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    if (this.element.matches(":popover-open")) this.element.hidePopover();
    this.element.hidden = true;
  }
}

/** The card in words. */
export function celebrated(name: string, trophies: readonly Item[], coins: number): string {
  const things = [...trophies.map(itemPhrase), ...(coins > 0 ? [coins === 1 ? "a gold coin" : `${coins} gold coins`] : [])];
  const list = things.length > 1 ? `${things.slice(0, -1).join(", ")} and ${things[things.length - 1]}` : things[0];
  return `Quest finished: ${name}. ${list ? `${list.charAt(0).toUpperCase()}${list.slice(1)}!` : "Well done!"}`;
}
