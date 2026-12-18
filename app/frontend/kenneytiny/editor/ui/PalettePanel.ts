import { TILE_PX, parseTile, sourceOf } from "../../core/TileMap";
import type { Brush, CatalogueStamp, TilePalette } from "../core/TilePalette";

/**
 * The Tiles panel. Pick a pack, then:
 *
 * - **Named**: the pack's stamps (multi-tile trees, houses, ...) and named
 *   tiles, or, with a search, matches across every pack.
 * - **Sheet**: every tile on the pack's sheet, in a grid, so any single tile
 *   can be picked (named or not).
 *
 * Choosing something makes it the brush (onChoose).
 */
export class PalettePanel {
  onChoose: (brush: Brush) => void = () => {};
  private brush: Brush;
  private pack: string;
  private view: "named" | "sheet" = "named";
  private readonly list: HTMLElement;
  private readonly search: HTMLInputElement;
  private readonly packSelect: HTMLSelectElement;
  private readonly current: HTMLElement;

  constructor(private readonly root: HTMLElement, private readonly palette: TilePalette,
              private readonly sheets: () => ReadonlyMap<string, HTMLImageElement>, private readonly assetsUrl: string) {
    this.list = root.querySelector("[data-palette-list]")!;
    this.search = root.querySelector("[data-palette-search]")!;
    this.packSelect = root.querySelector("[data-palette-pack]")!;
    this.current = root.querySelector("[data-palette-current]")!;
    const packs = palette.catalogue.packs;
    this.pack = packs[0].key;
    this.brush = palette.tileBrush(`${this.pack}:0`);
    this.packSelect.replaceChildren(...packs.map((p) => new Option(p.name, p.key)));
    this.packSelect.addEventListener("change", () => {
      this.pack = this.packSelect.value;
      this.render();
    });
    this.search.addEventListener("input", () => {
      if (this.search.value && this.view === "sheet") this.setView("named");
      else this.render();
    });
    for (const b of root.querySelectorAll<HTMLButtonElement>("[data-palette-view]")) {
      b.addEventListener("click", () => this.setView(b.dataset.paletteView as "named" | "sheet"));
    }
    this.list.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-brush]");
      if (button) this.choose(this.brushOf(button));
    });
  }

  get selected(): Brush {
    return this.brush;
  }

  /** A tile picked some other way (the inspector's "Use this tile"). */
  choose(brush: Brush): void {
    this.brush = brush;
    for (const b of this.list.querySelectorAll<HTMLButtonElement>("[data-brush]")) b.setAttribute("aria-pressed", String(b.dataset.brush === keyOf(brush)));
    this.showCurrent();
    this.onChoose(brush);
  }

  /** The next or previous thing in the list ([ and ] keys). */
  cycle(delta: number): void {
    const buttons = [...this.list.querySelectorAll<HTMLButtonElement>("[data-brush]")];
    if (!buttons.length) return;
    const index = buttons.findIndex((b) => b.dataset.brush === keyOf(this.brush));
    const next = buttons[(index + delta + buttons.length) % buttons.length];
    next.scrollIntoView({ block: "nearest" });
    this.choose(this.brushOf(next));
  }

  render(): void {
    const query = this.search.value.trim();
    const brushes = this.view === "sheet" ? this.palette.sheet(this.pack) : query ? this.palette.search(query) : this.palette.search("", this.pack);
    this.list.dataset.view = this.view;
    this.list.style.setProperty("--kt-palette-cols", String(this.palette.pack(this.pack)?.columns ?? 12));
    this.list.replaceChildren(...brushes.map((b) => this.button(b)));
    if (!brushes.length) {
      const empty = document.createElement("p");
      empty.className = "kt-hint";
      empty.textContent = query ? `Nothing called “${query}”. Try the Sheet view to pick any tile.` : "No named tiles in this pack yet. Try the Sheet view.";
      this.list.append(empty);
    }
    this.showCurrent();
  }

  private setView(view: "named" | "sheet"): void {
    this.view = view;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-palette-view]")) b.setAttribute("aria-pressed", String(b.dataset.paletteView === view));
    this.render();
  }

  private button(brush: Brush): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "kt-editor__brush";
    button.dataset.brush = keyOf(brush);
    button.setAttribute("aria-pressed", String(keyOf(brush) === keyOf(this.brush)));
    button.title = describe(brush);
    button.append(this.thumbnail(brush));
    if (this.view === "named") {
      const name = document.createElement("span");
      name.textContent = brush.name;
      button.append(name);
    } else {
      button.setAttribute("aria-label", describe(brush));
    }
    return button;
  }

  private brushOf(button: HTMLButtonElement): Brush {
    const key = button.dataset.brush!;
    if (key.startsWith("stamp:")) {
      const stamp = this.palette.catalogue.stamps.find((s) => s.id === key.slice(6))!;
      return { kind: "stamp", stamp, name: stamp.name };
    }
    return this.palette.tileBrush(key);
  }

  private showCurrent(): void {
    const label = document.createElement("span");
    label.textContent = describe(this.brush);
    this.current.replaceChildren(this.thumbnail(this.brush), label);
  }

  /** A tile is a CSS sprite (crisp at any size); a stamp is drawn on a small canvas. */
  private thumbnail(brush: Brush): HTMLElement {
    if (brush.kind === "tile") return this.tileSprite(brush.tile);
    return this.stampCanvas(brush.stamp);
  }

  /** In percentages, so it fits whatever size the thumbnail is drawn at. */
  private tileSprite(ref: string): HTMLElement {
    const tile = parseTile(ref);
    const { sx, sy } = sourceOf(tile);
    const pack = this.palette.pack(tile.pack)!;
    const span = document.createElement("span");
    span.className = "kt-editor__thumb";
    span.setAttribute("aria-hidden", "true");
    span.style.backgroundImage = `url(${this.assetsUrl}/${tile.pack}/tilemap.png)`;
    span.style.backgroundSize = `${pack.columns * 100}% ${pack.rows * 100}%`;
    span.style.backgroundPosition = `${percent(sx / TILE_PX, pack.columns)} ${percent(sy / TILE_PX, pack.rows)}`;
    return span;
  }

  private stampCanvas(stamp: CatalogueStamp): HTMLElement {
    const rows = stamp.rows.length;
    const cols = Math.max(...stamp.rows.map((r) => r.length));
    const canvas = document.createElement("canvas");
    canvas.className = "kt-editor__thumb kt-editor__thumb--stamp";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = cols * TILE_PX;
    canvas.height = rows * TILE_PX;
    const ctx = canvas.getContext("2d");
    const sheet = this.sheets().get(stamp.pack);
    if (ctx && sheet) {
      ctx.imageSmoothingEnabled = false;
      stamp.rows.forEach((row, z) => row.forEach((ref, x) => {
        if (!ref) return;
        const { sx, sy } = sourceOf(parseTile(ref));
        ctx.drawImage(sheet, sx, sy, TILE_PX, TILE_PX, x * TILE_PX, z * TILE_PX, TILE_PX, TILE_PX);
      }));
    }
    return canvas;
  }
}

/** background-position for the nth of `count` tiles along an axis. */
function percent(n: number, count: number): string {
  return `${count > 1 ? (n / (count - 1)) * 100 : 0}%`;
}

function keyOf(brush: Brush): string {
  return brush.kind === "stamp" ? `stamp:${brush.stamp.id}` : brush.tile;
}

/** "Grass (ground)", "Fence (object)", "Big tree (stamp, 2 × 3)". */
export function describe(brush: Brush): string {
  if (brush.kind === "stamp") {
    const rows = brush.stamp.rows;
    return `${brush.name} (stamp, ${Math.max(...rows.map((r) => r.length))} × ${rows.length})`;
  }
  return `${brush.name} (${brush.ground ? "ground" : "object"})`;
}
