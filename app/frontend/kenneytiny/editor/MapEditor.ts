import { cellsBetween } from "../../framework/editor/Brush";
import { Draft, type Settings, type VideoMode } from "../../framework/editor/Draft";
import { editorAction, type EditorAction } from "../../framework/editor/EditorKeys";
import { FillSwitch } from "../../framework/editor/FillSwitch";
import { History } from "../../framework/editor/History";
import { PointerGestures } from "../../framework/editor/PointerGestures";
import { Announcer } from "../../framework/ui/Announcer";
import { loadSheets } from "../render/TileView";
import { describeCell } from "./core/CellDescription";
import { EditableTiles, MAX_STACK, type Cell, type Layer, type StampShape } from "./core/EditableTiles";
import { TilePalette, type Brush, type Catalogue } from "./core/TilePalette";
import { EditorView } from "./EditorView";
import { Inspector } from "./ui/Inspector";
import { PalettePanel, describe as describeBrush } from "./ui/PalettePanel";

export interface Destination {
  readonly slug: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

/** What the server embeds in the editor page (see Kenneytiny::Editor::MapsController#edit). */
export interface EditorConfig {
  readonly map: { slug: string; name: string; video_mode: VideoMode; capacity: number | null; map_data: unknown };
  readonly lock_version: number;
  readonly destinations: readonly Destination[];
  readonly catalogue: Catalogue;
  readonly urls: { save: string; world: string; maps: string; assets: string };
}

type Tool = "select" | "paint" | "erase" | "spawn" | "portal" | "pan";
type TileDraft = Draft<EditableTiles>;

/**
 * The Kenney Tiny map editor: the imperative shell around the pure editor
 * core (EditableTiles, TilePalette, and the framework's History, Draft, Brush
 * and EditorKeys).
 *
 * One Paint tool places whatever the palette has selected: a ground tile, an
 * object, or a multi-tile stamp. Every change makes a new Draft; History holds
 * them for undo/redo and knows whether there are unsaved changes. A cell
 * cursor (moved by taps or the arrow keys) is the selection the inspector
 * shows and the keyboard acts on.
 */
export class MapEditor {
  private readonly announcer: Announcer;
  private readonly palette: TilePalette;
  private sheets: ReadonlyMap<string, HTMLImageElement> = new Map();
  private view!: EditorView;
  private panel!: PalettePanel;
  private fill!: FillSwitch;
  private inspector!: Inspector;
  private history: History<TileDraft>;
  private shown: TileDraft;
  private strokeBase: TileDraft | null = null;
  private strokeLast: Cell | null = null;
  private tool: Tool = "paint";
  private cursor: Cell;
  private hover: Cell | null = null;
  private lockVersion: number;
  private saving = false;
  private dirtyView = true;

  constructor(private readonly root: HTMLElement, private readonly config: EditorConfig) {
    this.announcer = new Announcer(root);
    this.palette = new TilePalette(config.catalogue);
    const { name, video_mode: videoMode, capacity } = config.map;
    const draft = new Draft(EditableTiles.fromMapData(config.map.map_data), { name, videoMode, capacity });
    this.history = History.start(draft);
    this.shown = draft;
    this.cursor = { ...draft.map.spawn };
    this.lockVersion = config.lock_version;
  }

  async start(): Promise<void> {
    this.sheets = await loadSheets(this.config.urls.assets, this.config.catalogue.packs.map((p) => p.key));
    const stage = this.root.querySelector<HTMLElement>("[data-editor-stage]")!;
    this.view = new EditorView(stage);
    this.view.setSheets(this.sheets);
    const canvas = this.view.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-roledescription", "map editor");
    canvas.setAttribute("aria-describedby", "kt-editor-keys");
    this.addKeyHelp(stage);

    this.panel = new PalettePanel(this.root.querySelector("[data-editor-palette]")!, this.palette, () => this.sheets, this.config.urls.assets);
    this.panel.onChoose = (brush) => {
      this.setTool("paint", false);
      this.announcer.say(`${describeBrush(brush)} selected.`);
      this.dirtyView = true;
    };
    this.panel.render();
    const fillButton = this.root.querySelector<HTMLButtonElement>("[data-fill-switch]")!;
    this.fill = new FillSwitch(fillButton);
    fillButton.addEventListener("click", () => {
      this.announcer.say(this.fill.on ? "Fill on: painting ground fills its connected area." : "Fill off.");
    });
    this.inspector = new Inspector(this.root.querySelector("[data-editor-inspector]")!, this.palette, {
      removeGround: (c) => this.change((m) => m.eraseGround(c.x, c.z), "Removed the ground."),
      setBlocks: (c, i, blocks) => this.change((m) => m.setBlocks(c.x, c.z, i, blocks), blocks ? "Blocks walking." : "Doesn't block walking."),
      setLayer: (c, i, layer) => this.change((m) => m.setLayer(c.x, c.z, i, layer), LAYER_MESSAGE[layer]),
      setSign: (c, i, sign) => this.change((m) => m.setSign(c.x, c.z, i, sign),
        sign.dynamic ? "Sign saved: visitors can write on it." : "Sign saved."),
      removeObject: (c, i) => this.change((m) => m.removeObject(c.x, c.z, i), "Removed."),
      pick: (tile) => this.panel.choose(this.palette.tileBrush(tile)),
      editPortal: (c) => this.openPortal(c),
      removePortal: (c) => this.change((m) => m.removePortal(c.x, c.z), "Removed the portal."),
      setSpawn: (c) => this.change((m) => m.setSpawn(c.x, c.z), `The spawn point is now ${c.x}, ${c.z}.`),
    }, (slug) => this.destinationName(slug));

    this.bindToolbar();
    this.bindActions();
    this.bindKeys(canvas);
    new PointerGestures(canvas, this.gestureHandler());
    window.addEventListener("beforeunload", (e) => {
      if (this.history.dirty) e.preventDefault();
    });
    window.addEventListener("resize", () => (this.dirtyView = true));

    this.setTool("paint", false);
    this.refreshChrome();
    this.root.querySelector<HTMLElement>("[data-editor-overlay]")!.hidden = true;
    this.root.dataset.ready = "true";
    requestAnimationFrame(() => this.frame());
  }

  // --- Changes, undo/redo ---------------------------------------------------

  private get draft(): TileDraft {
    return this.history.current;
  }

  /** One undoable change to the map. */
  private change(f: (map: EditableTiles) => EditableTiles, message: string): void {
    const next = this.draft.withMap(f(this.draft.map));
    if (next === this.draft) return;
    this.commit(next, message);
  }

  private commit(next: TileDraft, message: string | null): void {
    this.history = this.history.push(next);
    this.show(next);
    if (message) this.announcer.say(message);
  }

  private undo(): void {
    if (!this.history.canUndo) return;
    this.history = this.history.undo();
    this.show(this.draft);
    this.announcer.say("Undone.");
  }

  private redo(): void {
    if (!this.history.canRedo) return;
    this.history = this.history.redo();
    this.show(this.draft);
    this.announcer.say("Redone.");
  }

  private show(next: TileDraft): void {
    this.shown = next;
    if (!next.map.inBounds(this.cursor.x, this.cursor.z)) {
      this.cursor = { x: Math.min(this.cursor.x, next.map.width - 1), z: Math.min(this.cursor.z, next.map.height - 1) };
    }
    this.refreshChrome();
  }

  /** Everything outside the canvas that reflects the draft. */
  private refreshChrome(): void {
    const draft = this.shown;
    this.dirtyView = true;
    this.inspector.render(draft.map, this.cursor);
    this.button("undo").disabled = !this.history.canUndo;
    this.button("redo").disabled = !this.history.canRedo;
    const state = this.saving ? "Saving…" : this.history.dirty ? "Unsaved changes" : "Saved";
    for (const el of this.root.querySelectorAll("[data-editor-state]")) el.textContent = state;
    for (const el of this.root.querySelectorAll("[data-editor-name]")) el.textContent = draft.settings.name;
    document.title = `${this.history.dirty ? "• " : ""}Editing ${draft.settings.name} · Kenney Tiny`;
    this.root.dataset.cursor = `${this.cursor.x},${this.cursor.z}`;
    this.view.canvas.setAttribute("aria-label", `${draft.settings.name}, ${draft.map.width} by ${draft.map.height}. Cursor at ${this.describe(this.cursor)}`);
  }

  // --- Tools ----------------------------------------------------------------

  private setTool(tool: Tool, announce = true): void {
    this.tool = tool;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    this.view.canvas.dataset.tool = tool;
    this.dirtyView = true;
    if (announce) this.announcer.say(TOOL_HELP[tool]);
  }

  private get brush(): Brush {
    return this.panel.selected;
  }

  /** Painting a ground tile with Fill on (or Shift held) fills the area instead. */
  private filling(shift: boolean): boolean {
    return this.tool === "paint" && this.brush.kind === "tile" && this.brush.ground && (shift || this.fill.on);
  }

  /** The current tool at one cell, as the map it would make (portal and select open UI instead). */
  private applied(map: EditableTiles, { x, z }: Cell): EditableTiles {
    switch (this.tool) {
      case "paint": {
        const brush = this.brush;
        if (brush.kind === "stamp") return map.stamp(x, z, brush.stamp, (t) => this.palette.defaults(t));
        if (brush.ground) return map.paintGround(x, z, brush.tile);
        const { blocks, layer } = this.palette.defaults(brush.tile);
        return map.addObject(x, z, brush.tile, blocks, layer);
      }
      case "erase": return map.eraseTop(x, z);
      case "spawn": return map.setSpawn(x, z);
      default: return map;
    }
  }

  /** A tap, click, or Enter at a cell. */
  private applyAt(cell: Cell): void {
    this.moveCursor(cell, false);
    if (this.tool === "portal") return this.openPortal(cell);
    if (this.tool === "select" || this.tool === "pan") return this.announcer.say(this.describe(cell));
    const before = this.draft.map;
    const after = this.applied(before, cell);
    if (after === before) {
      if (this.tool === "paint" && before.objectsAt(cell.x, cell.z).length >= MAX_STACK) this.announcer.say(`That cell is full (${MAX_STACK} objects).`);
      return;
    }
    this.commit(this.draft.withMap(after), this.appliedMessage(cell));
  }

  private fillAt(cell: Cell): void {
    this.moveCursor(cell, false);
    const brush = this.brush;
    if (brush.kind !== "tile" || !brush.ground) return this.announcer.say("Fill paints ground: choose a ground tile first.");
    const { map, filled } = this.draft.map.fillGround(cell.x, cell.z, brush.tile);
    if (!filled) return this.announcer.say(`That area is already ${brush.name}.`);
    this.commit(this.draft.withMap(map), `Filled ${filled} ${filled === 1 ? "cell" : "cells"} with ${brush.name}.`);
  }

  private appliedMessage({ x, z }: Cell): string {
    switch (this.tool) {
      case "paint": return `Placed ${this.brush.name} at ${x}, ${z}.`;
      case "erase": return `Erased at ${x}, ${z}.`;
      case "spawn": return `The spawn point is now ${x}, ${z}.`;
      default: return "";
    }
  }

  private moveCursor(cell: Cell, announce: boolean): void {
    const map = this.draft.map;
    this.cursor = { x: Math.max(0, Math.min(map.width - 1, cell.x)), z: Math.max(0, Math.min(map.height - 1, cell.z)) };
    this.refreshChrome();
    if (announce) this.announcer.say(this.describe(this.cursor));
  }

  private describe(cell: Cell): string {
    return describeCell(this.shown.map, this.palette, cell.x, cell.z, (slug) => this.destinationName(slug));
  }

  private destinationName(slug: string): string {
    return this.config.destinations.find((d) => d.slug === slug)?.name ?? slug;
  }

  private cellAt(clientX: number, clientY: number): Cell | null {
    const cell = this.view.cellAt(clientX, clientY);
    return this.draft.map.inBounds(cell.x, cell.z) ? cell : null;
  }

  // --- Input ----------------------------------------------------------------

  private gestureHandler() {
    return {
      // Single tiles and the eraser paint as you drag; stamps and fills are taps.
      paints: (shift: boolean) => (this.tool === "erase" || (this.tool === "paint" && this.brush.kind === "tile")) && !this.filling(shift),
      pans: () => this.tool === "pan",
      tap: (x: number, y: number, shift: boolean) => {
        const cell = this.cellAt(x, y);
        if (cell && this.filling(shift)) this.fillAt(cell);
        else if (cell) this.applyAt(cell);
      },
      strokeStart: (x: number, y: number) => {
        const cell = this.cellAt(x, y);
        this.strokeBase = this.draft;
        this.strokeLast = cell;
        if (cell) this.paintStroke([cell]);
      },
      strokeMove: (x: number, y: number) => {
        const cell = this.cellAt(x, y);
        if (!cell || !this.strokeBase) return;
        if (this.strokeLast && cell.x === this.strokeLast.x && cell.z === this.strokeLast.z) return;
        // Every cell since the last sample, so a fast drag leaves no gaps.
        const path = this.strokeLast ? cellsBetween(this.strokeLast, cell).slice(1) : [cell];
        this.strokeLast = cell;
        this.paintStroke(path);
      },
      strokeEnd: () => {
        const base = this.strokeBase;
        this.strokeBase = null;
        if (!base || this.shown === base) return;
        this.commit(this.shown, this.tool === "erase" ? "Erased." : `Painted ${this.brush.name}.`);
      },
      strokeCancel: () => {
        if (!this.strokeBase) return;
        this.strokeBase = null;
        this.show(this.draft);
      },
      pan: (fx: number, fy: number, tx: number, ty: number) => {
        this.view.pan(fx, fy, tx, ty);
        this.dirtyView = true;
      },
      pinch: (factor: number) => {
        if (Math.abs(Math.log(factor)) < 0.08) return;
        this.view.zoomBy(factor > 1 ? 1 : -1);
        this.dirtyView = true;
      },
      zoom: (steps: number) => {
        this.view.zoomBy(steps);
        this.dirtyView = true;
      },
      hover: (x: number, y: number) => {
        this.hover = this.cellAt(x, y);
        this.dirtyView = true;
      },
      leave: () => {
        this.hover = null;
        this.dirtyView = true;
      },
    };
  }

  private paintStroke(cells: Cell[]): void {
    let map = this.shown.map;
    for (const cell of cells) map = this.applied(map, cell);
    const last = cells[cells.length - 1];
    if (last) this.cursor = last;
    if (map !== this.shown.map) this.show(this.shown.withMap(map));
    else this.refreshChrome();
  }

  private bindKeys(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("keydown", (e) => {
      if (!e.ctrlKey && !e.metaKey && (e.key === "+" || e.key === "=" || e.key === "-")) {
        e.preventDefault();
        this.view.zoomBy(e.key === "-" ? -1 : 1);
        this.dirtyView = true;
        return;
      }
      const action = editorAction(e);
      if (!action || action.type === "undo" || action.type === "redo" || action.type === "save") return; // handled below
      e.preventDefault();
      this.keyAction(action);
    });
    canvas.addEventListener("focus", () => (this.dirtyView = true));
    // Undo, redo and save work anywhere except while typing.
    document.addEventListener("keydown", (e) => {
      const action = editorAction(e);
      if (!action || !["undo", "redo", "save"].includes(action.type)) return;
      if (isTyping(e.target) || this.root.querySelector("dialog[open]")) return;
      e.preventDefault();
      this.keyAction(action);
    });
  }

  private keyAction(action: EditorAction): void {
    const { x, z } = this.cursor;
    switch (action.type) {
      case "move":
        this.moveCursor({ x: x + action.dx, z: z + action.dz }, true);
        this.view.reveal(this.cursor);
        break;
      case "apply":
        if (this.filling(false)) this.fillAt(this.cursor);
        else this.applyAt(this.cursor);
        break;
      case "fill":
        this.setTool("paint", false);
        this.fillAt(this.cursor);
        break;
      case "rotate":
        this.announcer.say("Tiny tiles don't rotate. Pick a turned tile from the sheet instead.");
        break;
      case "erase":
        this.change((m) => m.eraseTop(x, z), `Erased at ${x}, ${z}.`);
        break;
      case "palette":
        this.setTool("paint", false);
        this.panel.cycle(action.delta);
        break;
      case "undo": return this.undo();
      case "redo": return this.redo();
      case "save": return void this.save();
    }
  }

  private bindToolbar(): void {
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-tool]")) {
      b.addEventListener("click", () => this.setTool(b.dataset.tool as Tool));
    }
    // Phones: the palette and inspector are bottom sheets, one open at a time.
    const toggles = [...this.root.querySelectorAll<HTMLButtonElement>("[data-sheet]")];
    for (const t of toggles) {
      t.addEventListener("click", () => {
        const open = t.getAttribute("aria-expanded") !== "true";
        for (const other of toggles) {
          other.setAttribute("aria-expanded", String(open && other === t));
          document.getElementById(other.getAttribute("aria-controls")!)!.toggleAttribute("data-open", open && other === t);
        }
      });
    }
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-zoom]")) {
      b.addEventListener("click", () => {
        this.view.zoomBy(b.dataset.zoom === "in" ? 1 : -1);
        this.dirtyView = true;
      });
    }
  }

  private bindActions(): void {
    this.button("undo").addEventListener("click", () => this.undo());
    this.button("redo").addEventListener("click", () => this.redo());
    this.button("save").addEventListener("click", () => void this.save());
    this.button("settings").addEventListener("click", () => this.openSettings());
  }

  private button(action: string): HTMLButtonElement {
    return this.root.querySelector<HTMLButtonElement>(`[data-editor-action=${action}]`)!;
  }

  // --- Dialogs --------------------------------------------------------------

  private dialog(name: string): HTMLDialogElement {
    return this.root.querySelector<HTMLDialogElement>(`[data-editor-dialog=${name}]`)!;
  }

  private openSettings(): void {
    const dialog = this.dialog("settings");
    const form = dialog.querySelector("form")!;
    const { settings, map } = this.draft;
    field(form, "name").value = settings.name;
    field(form, "video_mode").value = settings.videoMode;
    field(form, "capacity").value = settings.capacity?.toString() ?? "";
    field(form, "width").value = String(map.width);
    field(form, "height").value = String(map.height);
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue !== "ok") return;
      const capacity = field(form, "capacity").value.trim();
      const next: Settings = {
        name: field(form, "name").value.trim() || settings.name,
        videoMode: field(form, "video_mode").value as VideoMode,
        capacity: capacity ? Math.max(1, Number.parseInt(capacity, 10)) : null,
      };
      const brush = this.brush;
      const fill = brush.kind === "tile" && brush.ground ? brush.tile : this.draft.map.groundAt(0, 0);
      const resized = this.draft.map.resize(Number(field(form, "width").value), Number(field(form, "height").value), fill);
      const draft = this.draft.withSettings(next).withMap(resized);
      if (draft !== this.draft) this.commit(draft, "Settings changed. Save to keep them.");
    }, { once: true });
    dialog.showModal();
  }

  private openPortal(cell: Cell): void {
    const destinations = this.config.destinations;
    if (!destinations.length) {
      this.announcer.say("There are no other maps for a portal to lead to.");
      this.showErrors(["There are no other maps for a portal to lead to. Create another map first."]);
      return;
    }
    const dialog = this.dialog("portal");
    const form = dialog.querySelector("form")!;
    const existing = this.draft.map.portalAt(cell.x, cell.z);
    dialog.querySelector("[data-portal-cell]")!.textContent = `${cell.x}, ${cell.z}`;
    dialog.querySelector<HTMLButtonElement>("[data-portal-remove]")!.hidden = !existing;
    const to = field<HTMLSelectElement>(form, "to");
    to.replaceChildren(...destinations.map((d) => new Option(d.name, d.slug)));
    const label = field(form, "label");
    const ax = field(form, "arrive_x");
    const az = field(form, "arrive_z");
    const limit = () => {
      const d = destinations.find((x) => x.slug === to.value)!;
      ax.max = String(d.width - 1);
      az.max = String(d.height - 1);
      return d;
    };
    const first = existing ? destinations.find((d) => d.slug === existing.to) ?? destinations[0] : destinations[0];
    to.value = first.slug;
    label.value = existing?.label ?? first.name;
    ax.value = String(existing?.arrive.x ?? Math.floor(first.width / 2));
    az.value = String(existing?.arrive.z ?? Math.floor(first.height / 2));
    limit();
    let previousName = first.name;
    to.onchange = () => {
      const d = limit();
      if (label.value === previousName) label.value = d.name; // the label follows the destination until you change it
      previousName = d.name;
    };
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "remove") this.change((m) => m.removePortal(cell.x, cell.z), `Removed the portal at ${cell.x}, ${cell.z}.`);
      if (dialog.returnValue !== "ok") return;
      const spec = { to: to.value, label: label.value, arrive: { x: Number(ax.value), z: Number(az.value) } };
      this.change((m) => m.setPortal(cell.x, cell.z, spec), `Portal to ${this.destinationName(spec.to)} at ${cell.x}, ${cell.z}.`);
    }, { once: true });
    dialog.showModal();
  }

  // --- Saving ---------------------------------------------------------------

  private async save(overwrite = false): Promise<void> {
    if (this.saving) return;
    const draft = this.draft;
    const problems = draft.map.problems();
    if (problems.length) return this.showErrors(problems);
    if (!this.history.dirty && !overwrite) {
      this.announcer.say("Nothing to save.");
      return;
    }

    this.saving = true;
    this.refreshChrome();
    try {
      const response = await fetch(this.config.urls.save, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": csrfToken() },
        body: JSON.stringify({ ...draft.toRequest(), lock_version: this.lockVersion, overwrite }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) {
        this.lockVersion = body.lock_version;
        this.history = this.history.markSaved(draft);
        this.showErrors([]);
        this.announcer.say("Saved. Anyone on the map sees the changes now.");
      } else if (response.status === 409) {
        this.resolveConflict();
      } else {
        this.showErrors(body.errors ?? [`Couldn't save (error ${response.status}). Try again.`]);
      }
    } catch {
      this.showErrors(["Couldn't reach the server. Check your connection and try again."]);
    } finally {
      this.saving = false;
      this.refreshChrome();
    }
  }

  private resolveConflict(): void {
    const dialog = this.dialog("conflict");
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "overwrite") void this.save(true);
      if (dialog.returnValue === "reload") {
        this.history = this.history.markSaved(); // don't warn about leaving: they chose to drop their changes
        window.location.reload();
      }
    }, { once: true });
    dialog.showModal();
  }

  private showErrors(errors: readonly string[]): void {
    const box = this.root.querySelector<HTMLElement>("[data-editor-errors]")!;
    box.hidden = errors.length === 0;
    if (!errors.length) return box.replaceChildren();
    const intro = document.createElement("p");
    intro.textContent = errors.length === 1 ? "Can't save yet:" : `Can't save yet (${errors.length} problems):`;
    const list = document.createElement("ul");
    list.append(...errors.map((e) => Object.assign(document.createElement("li"), { textContent: e })));
    const close = Object.assign(document.createElement("button"), { type: "button", textContent: "Dismiss", className: "kt-editor__btn kt-editor__btn--small" });
    close.addEventListener("click", () => {
      this.showErrors([]);
      this.view.canvas.focus();
    });
    box.replaceChildren(intro, list, close);
  }

  // --- Frame loop -----------------------------------------------------------

  private frame(): void {
    if (this.dirtyView) {
      this.dirtyView = false;
      this.view.draw(this.shown.map, { cursor: this.cursor, hover: this.hover, preview: this.preview() }, (slug) => this.destinationName(slug));
    }
    requestAnimationFrame(() => this.frame());
  }

  /** A ghost of what a tap would place, under the pointer (or the cursor while the canvas has focus). */
  private preview(): { at: Cell; shape: StampShape } | null {
    if (this.tool !== "paint") return null;
    const at = this.hover ?? (document.activeElement === this.view.canvas ? this.cursor : null);
    if (!at) return null;
    const brush = this.brush;
    const shape: StampShape = brush.kind === "stamp" ? brush.stamp : { layer: brush.ground ? "ground" : "objects", rows: [[brush.tile]] };
    return { at, shape };
  }

  private addKeyHelp(stage: HTMLElement): void {
    const help = document.createElement("p");
    help.id = "kt-editor-keys";
    help.className = "mt-sr-only";
    help.textContent = "Arrow keys move the cell cursor. Enter uses the selected tool, Shift+Enter fills the ground area. Delete erases, " +
      "left and right square brackets change the tile, plus and minus zoom. Control Z undoes, Control S saves.";
    stage.append(help);
  }
}

const LAYER_MESSAGE: Record<Layer, string> = {
  flat: "Drawn under people.",
  standing: "Drawn in depth order with people.",
  overhead: "Drawn over people.",
};

const TOOL_HELP: Record<Tool, string> = {
  select: "Select: tap a cell to see what's on it.",
  paint: "Paint: tap or drag to place the selected tile; stamps place with their top-left corner where you tap. With Fill on (or Shift held), ground fills its area.",
  erase: "Erase: tap or drag to remove the top object, then the portal, then the ground.",
  spawn: "Spawn: tap the cell where people arrive.",
  portal: "Portal: tap a cell to add or edit a portal.",
  pan: "Pan: drag to move the view.",
};

function field<T extends HTMLElement = HTMLInputElement>(form: HTMLFormElement, name: string): T {
  return form.elements.namedItem(name) as T;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

function csrfToken(): string {
  return document.querySelector<HTMLMetaElement>("meta[name=csrf-token]")?.content ?? "";
}
