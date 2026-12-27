import type { Item } from "../core/Items";
import { button, el, inFrench } from "./sheet";

/**
 * « Donner », in a conversation in the dream realm: what's in your bag, to
 * press and hand over. There only when there's something to give.
 */
export class Giving {
  readonly element = el("div", { className: "pl-give", hidden: true });
  private readonly toggle = inFrench(button("Donner", () => this.open(!!this.list.hidden), true), "Give something");
  private readonly list = el("ul", { className: "pl-give__list", id: "pl-give-list", hidden: true });
  private items: readonly Item[] = [];
  private put = false;

  constructor(private readonly assetsUrl: string, private readonly give: (item: Item) => void) {
    this.toggle.classList.add("pl-give__toggle");
    this.toggle.setAttribute("aria-controls", this.list.id);
    this.list.setAttribute("aria-label", "Donner");
    this.list.lang = "fr";
    this.element.append(this.toggle, this.list);
    this.open(false);
  }

  offer(items: readonly Item[]): void {
    this.items = items;
    this.list.replaceChildren(...items.map((item) => {
      const word = item.words.fr ?? item.name;
      const b = inFrench(el("button", { type: "button", className: "pl-give__thing" }, el("img", { src: `${this.assetsUrl}/${item.picture}`, alt: "", width: 40, height: 40 }), el("span", { textContent: word })), item.name);
      b.dataset.give = item.key;
      b.addEventListener("click", () => this.give(item));
      return el("li", {}, b);
    }));
    this.render();
  }

  /** Out of the way (+away+) while there's a card to read. */
  away(away: boolean): void {
    this.put = away;
    this.render();
  }

  close(): void {
    this.open(false);
  }

  private open(open: boolean): void {
    this.list.hidden = !open;
    this.toggle.setAttribute("aria-expanded", String(open));
  }

  private render(): void {
    this.element.hidden = this.put || this.items.length === 0;
  }
}
