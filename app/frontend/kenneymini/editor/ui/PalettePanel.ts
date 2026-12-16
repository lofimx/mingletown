import { key, PACK_LABELS, type CatalogueEntry, type Palette } from "../core/Palette";
import type { Thumbnails } from "../render/Thumbnails";

export type Kind = "floor" | "object";

/**
 * The model palette: Floors/Objects, a pack filter, search, and a listbox of
 * models with thumbnails. The listbox is one tab stop; arrows move the
 * selection (which follows focus), and the choice is what the Floor and
 * Object tools place.
 */
export class PalettePanel {
  onChoose: (entry: CatalogueEntry) => void = () => {};
  private kind: Kind = "object";
  private readonly chosen: Record<Kind, CatalogueEntry>;
  private readonly list: HTMLElement;
  private readonly pack: HTMLSelectElement;
  private readonly search: HTMLInputElement;
  private readonly observer: IntersectionObserver | null;
  private shown: CatalogueEntry[] = [];

  constructor(private readonly root: HTMLElement, private readonly palette: Palette, private readonly thumbnails: Thumbnails) {
    this.list = root.querySelector("[data-palette-list]")!;
    this.pack = root.querySelector("[data-palette-pack]")!;
    this.search = root.querySelector("[data-palette-search]")!;
    const floors = palette.filter("floor", null);
    this.chosen = {
      floor: floors.find((e) => e.pack === "skate" && e.model === "floor-concrete") ?? floors[0],
      object: palette.filter("object", null)[0],
    };
    this.observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach((e) => this.loadThumbnail(e.target as HTMLImageElement)), { root: this.list })
      : null;

    for (const button of root.querySelectorAll<HTMLButtonElement>("[data-kind]")) {
      button.addEventListener("click", () => this.choose(this.chosen[button.dataset.kind as Kind]));
    }
    this.pack.addEventListener("change", () => this.render());
    this.search.addEventListener("input", () => this.render());
    this.list.addEventListener("click", (e) => {
      const option = (e.target as Element).closest<HTMLElement>("[role=option]");
      if (option) this.choose(this.shown[Number(option.dataset.index)]);
    });
    this.list.addEventListener("keydown", (e) => this.keydown(e));
    this.showKind(this.kind);
  }

  selected(kind: Kind): CatalogueEntry {
    return this.chosen[kind];
  }

  /** Shows floors or objects (the Floor and Object tools call this). */
  showKind(kind: Kind): void {
    this.kind = kind;
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-kind]")) {
      button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
    }
    const current = this.pack.value;
    this.pack.replaceChildren(new Option("All packs", ""), ...this.palette.packs(kind).map((p) => new Option(PACK_LABELS[p] ?? p, p)));
    this.pack.value = this.palette.packs(kind).includes(current) ? current : "";
    const hint = this.root.querySelector<HTMLElement>("[data-floor-hint]");
    if (hint) hint.hidden = kind !== "floor";
    this.render();
  }

  /** The next or previous model in the list (the [ and ] keys). */
  cycle(delta: number): CatalogueEntry | null {
    if (!this.shown.length) return null;
    const at = this.shown.findIndex((e) => e === this.chosen[this.kind]);
    const next = this.shown[(at + delta + this.shown.length) % this.shown.length];
    this.choose(next);
    return next;
  }

  private choose(entry: CatalogueEntry | undefined): void {
    if (!entry) return;
    this.chosen[entry.kind] = entry;
    if (entry.kind !== this.kind) this.showKind(entry.kind);
    else this.markSelected();
    this.onChoose(entry);
  }

  private render(): void {
    this.observer?.disconnect();
    this.shown = this.palette.filter(this.kind, this.pack.value || null, this.search.value);
    this.list.replaceChildren(...this.shown.map((entry, index) => {
      const option = document.createElement("div");
      option.setAttribute("role", "option");
      option.id = `km-model-${key(entry).replace("/", "--")}`;
      option.dataset.index = String(index);
      option.dataset.model = key(entry);
      option.className = "km-editor__option";
      const img = document.createElement("img");
      img.alt = "";
      img.width = img.height = 56;
      img.dataset.key = key(entry);
      const name = document.createElement("span");
      name.textContent = entry.label;
      const pack = document.createElement("span");
      pack.className = "km-editor__option-pack";
      pack.textContent = PACK_LABELS[entry.pack] ?? entry.pack;
      option.append(img, name, pack);
      if (this.observer) this.observer.observe(img);
      else this.loadThumbnail(img);
      return option;
    }));
    if (!this.shown.length) {
      const empty = document.createElement("p");
      empty.className = "km-hint";
      empty.textContent = "No models match.";
      this.list.append(empty);
    }
    this.markSelected();
  }

  private markSelected(): void {
    let active: HTMLElement | null = null;
    for (const option of this.list.querySelectorAll<HTMLElement>("[role=option]")) {
      const selected = this.shown[Number(option.dataset.index)] === this.chosen[this.kind];
      option.setAttribute("aria-selected", String(selected));
      if (selected) active = option;
    }
    if (active) {
      this.list.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView?.({ block: "nearest" });
    } else this.list.removeAttribute("aria-activedescendant");
  }

  private keydown(e: KeyboardEvent): void {
    const at = this.shown.findIndex((entry) => entry === this.chosen[this.kind]);
    const last = this.shown.length - 1;
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: last }[e.key];
    if (to === undefined || last < 0) return;
    e.preventDefault();
    this.choose(this.shown[Math.max(0, Math.min(last, to))]);
  }

  private loadThumbnail(img: HTMLImageElement): void {
    if (img.src) return;
    this.observer?.unobserve(img);
    this.thumbnails.get(img.dataset.key!).then((url) => (img.src = url)).catch(() => {});
  }
}
