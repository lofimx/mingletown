import { syncKeyed } from "../ui/KeyedList";

export interface NameSuggestion {
  readonly name: string;
  readonly online: boolean;
}

export type NameFetcher = (query: string) => Promise<NameSuggestion[]>;

/** GET <namesUrl>?q=: every name the world knows, online and offline (e.g. /kenneytiny/names). */
export function fetchNamesFrom(namesUrl: string): NameFetcher {
  return async (query) => {
    const res = await fetch(`${namesUrl}?q=${encodeURIComponent(query)}`, { credentials: "same-origin", headers: { Accept: "application/json" } });
    return res.ok ? ((await res.json()) as NameSuggestion[]) : [];
  };
}

let counter = 0;

/**
 * An accessible @name suggestion listbox for a text field (combobox pattern):
 * ArrowUp/Down to move, Enter/Tab to pick, Escape to close. The owner decides
 * what "@partial" is being typed (queryAt) and how a pick is applied (onPick).
 */
export class Autocomplete {
  private readonly list: HTMLUListElement;
  private items: NameSuggestion[] = [];
  private active = -1;
  private readonly combobox: boolean;
  private requestId = 0;
  private timer = 0;

  constructor(
    private readonly field: HTMLInputElement | HTMLTextAreaElement,
    private readonly queryAt: () => string | null,
    private readonly onPick: (name: string) => void,
    private readonly fetcher: NameFetcher,
  ) {
    this.list = document.createElement("ul");
    this.list.className = "mt-autocomplete";
    this.list.id = `mt-autocomplete-${++counter}`;
    this.list.setAttribute("role", "listbox");
    this.list.setAttribute("aria-label", "Name suggestions");
    this.list.hidden = true;
    field.after(this.list);
    // An <input> becomes a full combobox. A <textarea> can't take that role (or
    // aria-expanded), so it stays a textbox that owns the listbox.
    this.combobox = field instanceof HTMLInputElement;
    if (this.combobox) field.setAttribute("role", "combobox");
    field.setAttribute("aria-autocomplete", "list");
    field.setAttribute("aria-controls", this.list.id);
    this.setExpanded(false);
    field.addEventListener("input", () => this.schedule());
    field.addEventListener("click", () => this.schedule());
    field.addEventListener("blur", () => window.setTimeout(() => this.close(), 150));
  }

  get isOpen(): boolean {
    return !this.list.hidden;
  }

  /** Handles navigation keys; returns true if the key was consumed. */
  handleKey(e: KeyboardEvent): boolean {
    if (!this.isOpen) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      this.move(e.key === "ArrowDown" ? 1 : -1);
    } else if ((e.key === "Enter" || e.key === "Tab") && this.active >= 0) {
      this.pick(this.items[this.active].name);
    } else if (e.key === "Escape") {
      this.close();
    } else {
      return false;
    }
    e.preventDefault();
    return true;
  }

  close(): void {
    this.list.hidden = true;
    this.setExpanded(false);
    this.field.removeAttribute("aria-activedescendant");
    this.active = -1;
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.update(), 120);
  }

  private async update(): Promise<void> {
    const query = this.queryAt();
    if (query === null) return this.close();
    const id = ++this.requestId;
    const items = await this.fetcher(query);
    if (id !== this.requestId) return; // a newer keystroke won
    this.items = items;
    if (items.length === 0) return this.close();
    // Update options in place (by name) so ids and DOM references stay stable as you type.
    syncKeyed(this.list, items, (item) => item.name, (item) => this.option(item), (li, item) => {
      li.querySelector(".mt-autocomplete__status")!.textContent = item.online ? "online" : "offline";
    });
    [...this.list.children].forEach((li, i) => (li.id = `${this.list.id}-${i}`));
    this.list.hidden = false;
    this.setExpanded(true);
    this.active = -1;
    this.move(1);
  }

  private setExpanded(open: boolean): void {
    if (this.combobox) this.field.setAttribute("aria-expanded", String(open));
  }

  private option(item: NameSuggestion): HTMLElement {
    const li = document.createElement("li");
    li.setAttribute("role", "option");
    li.dataset.name = item.name;
    const name = document.createElement("span");
    name.textContent = `@${item.name}`;
    const status = document.createElement("span");
    status.className = "mt-autocomplete__status";
    li.append(name, status);
    li.addEventListener("mousedown", (e) => {
      e.preventDefault();
      this.pick(item.name);
    });
    return li;
  }

  private move(delta: number): void {
    const n = this.items.length;
    this.active = (this.active + delta + n) % n;
    [...this.list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === this.active)));
    this.field.setAttribute("aria-activedescendant", `${this.list.id}-${this.active}`);
  }

  private pick(name: string): void {
    this.close();
    this.onPick(name);
  }
}
