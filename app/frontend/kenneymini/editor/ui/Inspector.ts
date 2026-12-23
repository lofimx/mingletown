import { signFields, type SignSpec } from "../../../framework/editor/SignFields";
import type { Cell, EditableMap } from "../core/EditableMap";
import type { Palette } from "../core/Palette";

export interface InspectorActions {
  rotateFloor(cell: Cell): void;
  removeFloor(cell: Cell): void;
  rotateObject(cell: Cell, index: number): void;
  setBlocks(cell: Cell, index: number, blocks: boolean): void;
  setSign(cell: Cell, index: number, sign: SignSpec): void;
  removeObject(cell: Cell, index: number): void;
  editPortal(cell: Cell): void;
  removePortal(cell: Cell): void;
  setSpawn(cell: Cell): void;
}

/**
 * The selected cell, as a list of what's on it with a button for every
 * change, so everything the canvas does by pointer is also reachable here.
 * Focus is kept on the same control across re-renders.
 */
export class Inspector {
  private readonly heading: HTMLElement;
  private readonly body: HTMLElement;

  constructor(private readonly root: HTMLElement, private readonly palette: Palette, private readonly actions: InspectorActions,
              private readonly destinationName: (slug: string) => string,
              private readonly storage: Pick<Storage, "getItem" | "setItem"> | null = safeStorage()) {
    this.heading = root.querySelector("[data-inspector-cell]")!;
    this.body = root.querySelector("[data-inspector-body]")!;
    const toggle = root.querySelector<HTMLButtonElement>("[data-inspector-toggle]");
    if (toggle) {
      this.setCollapsed(this.storage?.getItem(COLLAPSED_KEY) === "true");
      toggle.addEventListener("click", () => this.setCollapsed(!this.collapsed, true));
    }
  }

  get collapsed(): boolean {
    return this.root.hasAttribute("data-collapsed");
  }

  /** Collapsing leaves just the "Cell x, z" heading, giving the Models panel the room (remembered per browser). */
  setCollapsed(collapsed: boolean, remember = false): void {
    this.root.toggleAttribute("data-collapsed", collapsed);
    this.body.hidden = collapsed;
    this.root.querySelector("[data-inspector-toggle]")?.setAttribute("aria-expanded", String(!collapsed));
    if (!remember) return;
    try {
      this.storage?.setItem(COLLAPSED_KEY, String(collapsed));
    } catch {
      // not remembered
    }
  }

  render(map: EditableMap, cell: Cell): void {
    const focusKey = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-focus-key]")?.dataset.focusKey;
    this.heading.textContent = `${cell.x}, ${cell.z}`;
    const parts: HTMLElement[] = [];

    const floor = map.floorAt(cell.x, cell.z);
    const floorRow = row(floor ? `Floor: ${this.palette.labelOf(floor)}` : "No floor");
    if (floor) {
      floorRow.append(
        button("Rotate", `Rotate floor ${this.palette.labelOf(floor)}`, "floor-rotate", () => this.actions.rotateFloor(cell)),
        button("Remove", `Remove floor ${this.palette.labelOf(floor)}`, "floor-remove", () => this.actions.removeFloor(cell)),
      );
    }
    parts.push(floorRow);

    const objects = map.objectsAt(cell.x, cell.z);
    if (objects.length) {
      const list = document.createElement("ol");
      list.className = "km-editor__stack";
      list.setAttribute("aria-label", "Objects, bottom first");
      objects.forEach((o, i) => {
        const label = this.palette.labelOf(o);
        const item = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = label;
        const blocks = button("Blocks walking", `${label} blocks walking`, `blocks-${i}`, () => this.actions.setBlocks(cell, i, !o.blocks));
        blocks.setAttribute("role", "switch");
        blocks.setAttribute("aria-checked", String(o.blocks));
        item.append(
          name,
          button("Rotate", `Rotate ${label}`, `rotate-${i}`, () => this.actions.rotateObject(cell, i)),
          blocks,
          button("Remove", `Remove ${label}`, `remove-${i}`, () => this.actions.removeObject(cell, i)),
        );
        if (this.palette.isSign(o) || this.palette.talks(o)) {
          item.append(signFields("km", this.palette.entry(o)?.label ?? "sign", o.sign ?? { text: "", dynamic: false }, `sign-${i}`,
            (sign) => this.actions.setSign(cell, i, sign), { words: this.palette.talks(o) }));
        }
        list.append(item);
      });
      parts.push(list);
    }

    const portal = map.portalAt(cell.x, cell.z);
    const portalRow = row(portal ? `Portal to ${this.destinationName(portal.to)}: “${portal.label}”` : "");
    portalRow.append(button(portal ? "Edit portal" : "Add portal here", null, "portal-edit", () => this.actions.editPortal(cell)));
    if (portal) portalRow.append(button("Remove portal", null, "portal-remove", () => this.actions.removePortal(cell)));
    parts.push(portalRow);

    const isSpawn = map.spawn.x === cell.x && map.spawn.z === cell.z;
    const spawnRow = row(isSpawn ? "This is the spawn point." : "");
    if (!isSpawn) spawnRow.append(button("Make this the spawn point", null, "spawn", () => this.actions.setSpawn(cell)));
    parts.push(spawnRow);

    this.body.replaceChildren(...parts);
    if (!focusKey) return;
    // Keep focus on the same control; if it's gone (e.g. the last object was removed), use the first one left.
    const target = this.body.querySelector<HTMLElement>(`[data-focus-key="${focusKey}"]`) ?? this.body.querySelector<HTMLElement>("button");
    target?.focus();
  }
}

const COLLAPSED_KEY = "km.editor.cellCollapsed";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function row(text: string): HTMLElement {
  const p = document.createElement("p");
  p.className = "km-editor__row";
  if (text) {
    const span = document.createElement("span");
    span.textContent = text;
    p.append(span);
  }
  return p;
}

function button(text: string, label: string | null, focusKey: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "km-editor__btn km-editor__btn--small";
  b.textContent = text;
  if (label) b.setAttribute("aria-label", label);
  b.dataset.focusKey = focusKey;
  b.addEventListener("click", onClick);
  return b;
}
