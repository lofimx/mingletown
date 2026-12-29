import { itemPhrase, parseItem, type Item } from "../../core/Items";
import { el, inFrench, bouton, sheet, statusLine } from "../sheet";

interface Kept {
  readonly item: Item;
  readonly count: number;
}

/** What a cupboard of the castle holds (Pali::CastleActions#storage), and what in your bag could go in it. */
export interface Storage {
  readonly place: string;
  readonly items: readonly Kept[];
  readonly own: boolean;
  readonly won: boolean;
  readonly bag: readonly Item[];
}

const list = (json: unknown): Record<string, unknown>[] => (Array.isArray(json) ? json.filter((e) => typeof e === "object" && e !== null) : []);

export function parseStorage(msg: Record<string, unknown>): Storage {
  return {
    place: String(msg.place), own: msg.own === true, won: msg.won === true,
    items: list(msg.items).flatMap((i) => { const item = parseItem(i); return item ? [{ item, count: Number(i.count) || 1 }] : []; }),
    bag: list(msg.bag).filter((i) => i.storable === true).flatMap((i) => parseItem(i) ?? []),
  };
}

/** The bedroom's chest or the kitchen's cupboard: press a thing to put it in, or to take it out. A guest may only look. */
export class StorageDialog {
  readonly dialog: HTMLDialogElement;
  private readonly heading: HTMLHeadingElement;
  private readonly note = el("p", { className: "pl-sheet__text" });
  private readonly inside = el("ul", { className: "pl-castle__things" });
  private readonly bag = el("ul", { className: "pl-castle__things" });
  private readonly bagPart: HTMLElement;
  private readonly status = statusLine();
  onStow: (item: string) => void = () => {};
  onFetch: (item: string) => void = () => {};

  constructor(host: HTMLElement, private readonly assetsUrl: string) {
    const { dialog, heading } = sheet(host, "storage", "Le coffre");
    this.dialog = dialog;
    this.heading = heading;
    const titled = (id: string, french: string, english: string, things: HTMLElement) => {
      things.setAttribute("aria-labelledby", id);
      return el("section", {}, inFrench(el("h3", { id, className: "pl-castle__subtitle", textContent: french }), english), things);
    };
    this.bagPart = titled("pl-storage-bag", "Dans ton sac", "In your bag", this.bag);
    dialog.append(this.note, titled("pl-storage-inside", "Dedans", "Inside", this.inside), this.bagPart, this.status, bouton("Fermer", "Close", () => dialog.close(), true));
  }

  show({ place, items, own, won, bag }: Storage): void {
    const chest = place === "coffre";
    this.heading.textContent = chest ? "Le coffre" : "Le placard";
    inFrench(this.heading, chest ? "The chest" : "The cupboard");
    const mine = own && won;
    this.note.textContent = mine ? "Press something to put it in, or to take it out. It stays here, safe, as long as you like."
      : own ? "This isn't your castle yet. When it is, you can keep things here." : "These are your friend's things. You can look.";
    const held = (document.activeElement as HTMLElement | null)?.dataset.thing; // drawn again under your finger
    this.fill(this.inside, items, mine ? (key) => this.onFetch(key) : null, "Take out");
    this.fill(this.bag, bag.map((item) => ({ item, count: 1 })), mine ? (key) => this.onStow(key) : null, "Put in");
    this.bagPart.hidden = !mine;
    if (!this.dialog.open) {
      this.status.textContent = "";
      this.dialog.showModal();
    } else if (held) {
      this.status.textContent = "Done.";
      const again = this.dialog.querySelector<HTMLElement>(`[data-thing="${CSS.escape(held)}"]`);
      (again ?? this.dialog.querySelector<HTMLElement>("button"))?.focus();
    }
  }

  private fill(ul: HTMLElement, things: readonly Kept[], press: ((key: string) => void) | null, verb: string): void {
    ul.replaceChildren(...things.map(({ item, count }) => {
      const words = el("span", { lang: "fr", textContent: item.words.fr ?? item.name });
      const inner = [el("img", { src: `${this.assetsUrl}/${item.picture}`, alt: "", width: 48, height: 48 }), words, ...(count > 1 ? [el("span", { className: "pl-castle__count", textContent: `× ${count}` })] : [])];
      if (!press) return el("li", { className: "pl-castle__thing", title: item.name }, ...inner);
      const button = el("button", { type: "button", className: "pl-castle__thing", title: `${verb}: ${itemPhrase(item)}` }, ...inner);
      button.setAttribute("aria-description", button.title);
      button.dataset.thing = item.key;
      button.addEventListener("click", () => press(item.key));
      return el("li", {}, button);
    }));
    if (things.length === 0) ul.append(inFrench(el("li", { className: "pl-castle__empty", textContent: "Rien." }), "Nothing"));
  }
}
