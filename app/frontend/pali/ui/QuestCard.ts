import type { Item } from "../core/Items";
import { itemPhrase } from "../core/Items";

const SHOWN_MS = 6000;

/**
 * A quest finished: a card in the middle of the world, holding up what it
 * was all about (its trophies), or a star. It never takes focus: it's a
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

  show(name: string, trophies: readonly Item[], coins: number): void {
    this.title.textContent = name;
    this.words.textContent = celebrated(name, trophies, coins).replace(`Quest finished: ${name}. `, "");
    this.things.replaceChildren(...(trophies.length > 0 ? trophies.map((item) => {
      const img = document.createElement("img");
      img.src = `${this.assetsUrl}/${item.picture}`;
      img.alt = "";
      img.width = img.height = 96;
      return img;
    }) : [Object.assign(document.createElement("span"), { className: "pl-quest__star", textContent: "★" })]));
    this.element.hidden = false;
    this.element.showPopover?.();
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), SHOWN_MS);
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
