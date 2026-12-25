import type { Object3D } from "three";
import { Announcer } from "../../framework/ui/Announcer";
import { ModelLibrary } from "../../framework/three/ModelLibrary";
import { WorldView } from "../render/WorldView";
import { cellsBetween } from "../../framework/editor/Brush";
import { describeCell } from "./core/CellDescription";
import { Draft, type Settings, type VideoMode } from "../../framework/editor/Draft";
import { EditableMap, type Cell } from "./core/EditableMap";
import { editorAction, type EditorAction } from "../../framework/editor/EditorKeys";
import { History } from "../../framework/editor/History";
import { Palette, type CatalogueEntry } from "./core/Palette";
import { PointerGestures } from "../../framework/editor/PointerGestures";
import { CellLayer } from "./render/CellLayer";
import { Markers } from "./render/Markers";
import { Thumbnails } from "./render/Thumbnails";
import { FillSwitch } from "../../framework/editor/FillSwitch";
import { Inspector } from "./ui/Inspector";
import { PalettePanel } from "./ui/PalettePanel";

export interface Destination {
  readonly slug: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

/** What the server embeds in the editor page (see Editor::MapsController#edit). */
export interface EditorConfig {
  readonly map: { slug: string; name: string; video_mode: VideoMode; capacity: number | null; map_data: unknown };
  readonly lock_version: number;
  readonly destinations: readonly Destination[];
  readonly catalogue: readonly CatalogueEntry[];
  readonly urls: { save: string; world: string; maps: string; assets: string };
}

type Tool = "select" | "floor" | "object" | "erase" | "spawn" | "portal" | "pan";
const PAINTS: readonly Tool[] = ["floor", "erase"];

/**
 * The map editor: the imperative shell around the pure editor core
 * (EditableMap, History, Draft, Brush, Palette, EditorKeys).
 *
 * Every change makes a new Draft; History holds them for undo/redo and
 * knows whether there are unsaved changes. The view only redraws cells that
 * changed. A cell cursor (moved by taps or the arrow keys) is the selection
 * the inspector shows and the keyboard acts on.
 */
export class MapEditor {
  private readonly announcer: Announcer;
  private readonly library: ModelLibrary;
  private readonly palette: Palette;
  private readonly cells: CellLayer;
  private readonly markers = new Markers();
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private view!: WorldView;
  private panel!: PalettePanel;
  private fill!: FillSwitch;
  private inspector!: Inspector;
  private history: History<Draft<EditableMap>>;
  private shown: Draft<EditableMap>;
  private strokeBase: Draft<EditableMap> | null = null;
  private strokeLast: Cell | null = null;
  private tool: Tool = "select";
  private cursor: Cell;
  private cameraTarget: Cell | null = null;
  private lockVersion: number;
  private saving = false;
  private portalLabels: Object3D[] = [];
  private lastFrame = 0;

  constructor(private readonly root: HTMLElement, private readonly config: EditorConfig) {
    this.announcer = new Announcer(root);
    this.library = new ModelLibrary(config.urls.assets);
    this.palette = new Palette(config.catalogue);
    this.cells = new CellLayer(this.library);
    const { name, video_mode: videoMode, capacity } = config.map;
    const draft = new Draft(EditableMap.fromMapData(config.map.map_data), { name, videoMode, capacity });
    this.history = History.start(draft);
    this.shown = draft;
    this.cursor = { ...draft.map.spawn };
    this.lockVersion = config.lock_version;
  }

  async start(): Promise<void> {
    const stage = this.root.querySelector<HTMLElement>("[data-editor-stage]")!;
    this.view = new WorldView(stage);
    this.view.add(this.cells.root);
    this.view.add(this.markers.root);
    const canvas = this.view.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-roledescription", "map editor");
    canvas.setAttribute("aria-describedby", "km-editor-keys");
    this.addKeyHelp(stage);

    this.panel = new PalettePanel(this.root.querySelector("[data-editor-palette]")!, this.palette, new Thumbnails(this.library));
    this.panel.onChoose = (entry) => {
      this.setTool(entry.kind === "floor" ? "floor" : "object", false);
      this.announcer.say(`${this.palette.labelOf(entry)} selected.`);
    };
    const fillButton = this.root.querySelector<HTMLButtonElement>("[data-fill-switch]")!;
    this.fill = new FillSwitch(fillButton);
    this.fill.onChange = (on) => this.view.canvas.toggleAttribute("data-fill", on);
    fillButton.addEventListener("click", () => {
      if (this.fill.on && this.tool !== "floor") this.setTool("floor", false);
      this.announcer.say(this.fill.on ? "Fill on: tap or press Enter on a cell to fill its floor area." : "Fill off.");
    });
    this.inspector = new Inspector(this.root.querySelector("[data-editor-inspector]")!, this.palette, {
      rotateFloor: (c) => this.change((m) => m.rotateFloor(c.x, c.z), "Rotated the floor."),
      removeFloor: (c) => this.change((m) => m.eraseFloor(c.x, c.z), "Removed the floor."),
      rotateObject: (c, i) => this.change((m) => m.rotateObject(c.x, c.z, i), "Rotated."),
      setBlocks: (c, i, blocks) => this.change((m) => m.setBlocks(c.x, c.z, i, blocks), blocks ? "Blocks walking." : "Doesn't block walking."),
      setSign: (c, i, sign) => this.change((m) => m.setSign(c.x, c.z, i, sign),
        sign.dynamic ? "Sign saved: visitors can write on it." : "Sign saved."),
      removeObject: (c, i) => this.change((m) => m.removeObject(c.x, c.z, i), "Removed."),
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

    await this.redraw(null, this.shown);
    this.view.follow({ x: (this.shown.map.width - 1) / 2, z: (this.shown.map.height - 1) / 2 }, 0, true);
    this.root.querySelector<HTMLElement>("[data-editor-overlay]")!.hidden = true;
    this.root.dataset.ready = "true";
    requestAnimationFrame((t) => this.frame(t));
  }

  // --- Changes, undo/redo ---------------------------------------------------

  private get draft(): Draft<EditableMap> {
    return this.history.current;
  }

  /** One undoable change to the map. */
  private change(f: (map: EditableMap) => EditableMap, message: string): void {
    const next = this.draft.withMap(f(this.draft.map));
    if (next === this.draft) return;
    this.commit(next, message);
  }

  private commit(next: Draft<EditableMap>, message: string | null): void {
    this.history = this.history.push(next);
    void this.show(next);
    if (message) this.announcer.say(message);
  }

  private undo(): void {
    if (!this.history.canUndo) return;
    this.history = this.history.undo();
    void this.show(this.draft);
    this.announcer.say("Undone.");
  }

  private redo(): void {
    if (!this.history.canRedo) return;
    this.history = this.history.redo();
    void this.show(this.draft);
    this.announcer.say("Redone.");
  }

  private async show(next: Draft<EditableMap>): Promise<void> {
    const previous = this.shown;
    this.shown = next;
    if (!next.map.inBounds(this.cursor.x, this.cursor.z)) {
      this.cursor = { x: Math.min(this.cursor.x, next.map.width - 1), z: Math.min(this.cursor.z, next.map.height - 1) };
    }
    this.refreshChrome();
    await this.redraw(previous, next);
  }

  private async redraw(previous: Draft<EditableMap> | null, next: Draft<EditableMap>): Promise<void> {
    if (!previous || previous.map.width !== next.map.width || previous.map.height !== next.map.height) {
      this.markers.setSize(next.map.width, next.map.height);
    }
    this.markers.setSpawn(next.map.spawn);
    this.markers.setCursor(this.cursor);
    this.drawPortalLabels(next.map);
    if (!previous) this.refreshChrome();
    await this.cells.sync(previous?.map ?? null, next.map);
  }

  /** Everything outside the 3D view that reflects the draft. */
  private refreshChrome(): void {
    const draft = this.shown;
    this.markers.setCursor(this.cursor);
    this.markers.setSpawn(draft.map.spawn);
    this.inspector.render(draft.map, this.cursor);
    this.button("undo").disabled = !this.history.canUndo;
    this.button("redo").disabled = !this.history.canRedo;
    const state = this.saving ? "Saving…" : this.history.dirty ? "Unsaved changes" : "Saved";
    for (const el of this.root.querySelectorAll("[data-editor-state]")) el.textContent = state;
    for (const el of this.root.querySelectorAll("[data-editor-name]")) el.textContent = draft.settings.name;
    document.title = `${this.history.dirty ? "• " : ""}Editing ${draft.settings.name} · Kenney Mini`;
    this.view.canvas.setAttribute("aria-label", `${draft.settings.name}, ${draft.map.width} by ${draft.map.height}. Cursor at ${this.describe(this.cursor)}`);
  }

  private drawPortalLabels(map: EditableMap): void {
    for (const label of this.portalLabels) this.view.remove(label);
    this.portalLabels = map.allPortals().map((p) => {
      const tag = document.createElement("span");
      tag.className = "km-portal km-portal--tag";
      tag.setAttribute("aria-hidden", "true");
      tag.textContent = `→ ${p.label || "?"}`;
      return this.view.addLabel(tag, p, 1.1);
    });
  }

  // --- Tools ----------------------------------------------------------------

  private setTool(tool: Tool, announce = true): void {
    this.tool = tool;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    if (tool === "floor" || tool === "object") this.panel.showKind(tool);
    this.view.canvas.dataset.tool = tool;
    if (announce) this.announcer.say(`${TOOL_HELP[tool]}`);
  }

  /** The current tool at one cell, as the map it would make (portal and select open UI instead). */
  private applied(map: EditableMap, { x, z }: Cell): EditableMap {
    switch (this.tool) {
      case "floor": return map.paintFloor(x, z, this.panel.selected("floor"));
      case "erase": return map.eraseTop(x, z);
      case "object": {
        const entry = this.panel.selected("object");
        return map.addObject(x, z, entry, entry.blocks);
      }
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
      if (this.tool === "object" && before.objectsAt(cell.x, cell.z).length >= 8) this.announcer.say("That cell is full (8 objects).");
      return;
    }
    this.commit(this.draft.withMap(after), this.appliedMessage(cell));
  }

  /** Shift+click or Shift+Enter with the Floor tool: flood fill the connected area of the same floor. */
  private fillAt(cell: Cell): void {
    this.moveCursor(cell, false);
    const floor = this.panel.selected("floor");
    const { map, filled } = this.draft.map.fillFloor(cell.x, cell.z, floor);
    if (!filled) return this.announcer.say(`That area already has ${this.palette.labelOf(floor)}.`);
    this.commit(this.draft.withMap(map), `Filled ${filled} ${filled === 1 ? "cell" : "cells"} with ${this.palette.labelOf(floor)}.`);
  }

  private appliedMessage({ x, z }: Cell): string {
    switch (this.tool) {
      case "floor": return `Painted ${this.palette.labelOf(this.panel.selected("floor"))} at ${x}, ${z}.`;
      case "object": return `Placed ${this.palette.labelOf(this.panel.selected("object"))} at ${x}, ${z}.`;
      case "erase": return `Erased at ${x}, ${z}.`;
      case "spawn": return `The spawn point is now ${x}, ${z}.`;
      default: return "";
    }
  }

  private moveCursor(cell: Cell, announce: boolean): void {
    const map = this.draft.map;
    this.cursor = { x: Math.max(0, Math.min(map.width - 1, cell.x)), z: Math.max(0, Math.min(map.height - 1, cell.z)) };
    this.root.dataset.cursor = `${this.cursor.x},${this.cursor.z}`;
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
    const at = this.view.groundAt(clientX, clientY);
    if (!at) return null;
    const cell = { x: Math.round(at.x), z: Math.round(at.z) };
    return this.draft.map.inBounds(cell.x, cell.z) ? cell : null;
  }

  // --- Input ----------------------------------------------------------------

  private gestureHandler() {
    return {
      paints: (shift: boolean) => PAINTS.includes(this.tool) && !(this.tool === "floor" && (shift || this.fill.on)),
      pans: () => this.tool === "pan",
      tap: (x: number, y: number, shift: boolean) => {
        const cell = this.cellAt(x, y);
        if (cell && this.tool === "floor" && (shift || this.fill.on)) this.fillAt(cell);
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
        // Every cell since the last sample, so a fast drag leaves no gaps (each cell once).
        const path = this.strokeLast ? cellsBetween(this.strokeLast, cell).slice(1) : [cell];
        this.strokeLast = cell;
        this.paintStroke(path);
      },
      strokeEnd: () => {
        const base = this.strokeBase;
        this.strokeBase = null;
        if (!base || this.shown === base) return;
        const painted = this.shown.map.changedCells(base.map).length;
        this.commit(this.shown, `${this.tool === "erase" ? "Erased" : "Painted"} ${painted} ${painted === 1 ? "cell" : "cells"}.`);
      },
      strokeCancel: () => {
        if (!this.strokeBase) return;
        this.strokeBase = null;
        void this.show(this.draft);
      },
      pan: (fx: number, fy: number, tx: number, ty: number) => {
        this.cameraTarget = null;
        this.view.panScreen(fx, fy, tx, ty);
      },
      pinch: (factor: number) => this.view.zoomByFactor(factor),
      zoom: (steps: number) => this.view.zoomBy(steps),
      hover: (x: number, y: number) => this.markers.setHover(this.cellAt(x, y)),
      leave: () => this.markers.setHover(null),
    };
  }

  private paintStroke(cells: Cell[]): void {
    let map = this.shown.map;
    for (const cell of cells) map = this.applied(map, cell);
    const last = cells[cells.length - 1];
    if (last) this.cursor = last;
    if (map !== this.shown.map) void this.show(this.shown.withMap(map));
    else this.refreshChrome();
  }

  private bindKeys(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("keydown", (e) => {
      const action = editorAction(e);
      if (!action || action.type === "undo" || action.type === "redo" || action.type === "save") return; // handled below
      e.preventDefault();
      this.keyAction(action);
    });
    canvas.addEventListener("focus", () => this.markers.setCursor(this.cursor));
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
        this.cameraTarget = this.cursor;
        break;
      case "apply":
        if (this.tool === "floor" && this.fill.on) this.fillAt(this.cursor);
        else this.applyAt(this.cursor);
        break;
      case "fill":
        if (this.tool !== "floor") this.setTool("floor", false);
        this.fillAt(this.cursor);
        break;
      case "rotate":
        if (this.draft.map.objectsAt(x, z).length) this.change((m) => m.rotateObject(x, z), `Rotated the top object at ${x}, ${z}.`);
        else this.change((m) => m.rotateFloor(x, z), `Rotated the floor at ${x}, ${z}.`);
        break;
      case "erase":
        this.change((m) => m.eraseTop(x, z), `Erased at ${x}, ${z}.`);
        break;
      case "palette": {
        if (this.tool !== "floor" && this.tool !== "object") this.setTool("object", false);
        this.panel.cycle(action.delta);
        break;
      }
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
      const resized = this.draft.map.resize(Number(field(form, "width").value), Number(field(form, "height").value), this.panel.selected("floor"));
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
    const close = Object.assign(document.createElement("button"), { type: "button", textContent: "Dismiss", className: "km-editor__btn km-editor__btn--small" });
    close.addEventListener("click", () => {
      this.showErrors([]);
      this.view.canvas.focus();
    });
    box.replaceChildren(intro, list, close);
  }

  // --- Frame loop -----------------------------------------------------------

  private frame(now: number): void {
    const dt = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    if (this.cameraTarget) this.view.follow(this.cameraTarget, dt, this.reducedMotion.matches);
    this.view.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  private addKeyHelp(stage: HTMLElement): void {
    const help = document.createElement("p");
    help.id = "km-editor-keys";
    help.className = "mt-sr-only";
    help.textContent = "Arrow keys move the cell cursor. Enter uses the selected tool, Shift+Enter fills the floor area. R rotates, Delete erases, " +
      "left and right square brackets change the model. Control Z undoes, Control S saves.";
    stage.append(help);
  }
}

const TOOL_HELP: Record<Tool, string> = {
  select: "Select: tap a cell to see what's on it.",
  floor: "Floor: tap or drag to paint floor tiles. With Fill on (or Shift held), a tap fills the connected area.",
  object: "Object: tap a cell to place the selected model on top.",
  erase: "Erase: tap or drag to remove the top object, then the portal, then the floor.",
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
