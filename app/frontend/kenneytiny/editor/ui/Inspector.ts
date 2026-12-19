import { signFields, type SignSpec } from "../../../framework/editor/SignFields";
import type { Cell, EditableTiles, Layer } from "../core/EditableTiles";
import type { TilePalette } from "../core/TilePalette";

export interface InspectorActions {
  removeGround(cell: Cell): void;
  setBlocks(cell: Cell, index: number, blocks: boolean): void;
  setLayer(cell: Cell, index: number, layer: Layer): void;
  setSign(cell: Cell, index: number, sign: SignSpec): void;
  removeObject(cell: Cell, index: number): void;
  pick(tile: string): void;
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

  constructor(root: HTMLElement, private readonly palette: TilePalette, private readonly actions: InspectorActions,
              private readonly destinationName: (slug: string) => string) {
    this.heading = root.querySelector("[data-inspector-cell]")!;
    this.body = root.querySelector("[data-inspector-body]")!;
  }

  render(map: EditableTiles, cell: Cell): void {
    const focusKey = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-focus-key]")?.dataset.focusKey;
    this.heading.textContent = `${cell.x}, ${cell.z}`;
    const parts: HTMLElement[] = [];

    const ground = map.groundAt(cell.x, cell.z);
    const groundRow = row(ground ? `Ground: ${this.palette.nameOf(ground)}` : "No ground");
    if (ground) {
      groundRow.append(
        button("Use", `Paint with ${this.palette.nameOf(ground)}`, "ground-pick", () => this.actions.pick(ground)),
        button("Remove", `Remove ground ${this.palette.nameOf(ground)}`, "ground-remove", () => this.actions.removeGround(cell)),
      );
    }
    parts.push(groundRow);

    const objects = map.objectsAt(cell.x, cell.z);
    if (objects.length) {
      const list = document.createElement("ol");
      list.className = "kt-editor__stack";
      list.setAttribute("aria-label", "Objects, bottom first");
      objects.forEach((o, i) => {
        const name = this.palette.nameOf(o.tile);
        const item = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = name;
        const blocks = button("Blocks walking", `${name} blocks walking`, `blocks-${i}`, () => this.actions.setBlocks(cell, i, !o.blocks));
        blocks.setAttribute("role", "switch");
        blocks.setAttribute("aria-checked", String(o.blocks));
        item.append(
          label,
          button("Use", `Paint with ${name}`, `pick-${i}`, () => this.actions.pick(o.tile)),
          blocks,
          layerSelect(name, o.layer, `layer-${i}`, (layer) => this.actions.setLayer(cell, i, layer)),
          button("Remove", `Remove ${name}`, `remove-${i}`, () => this.actions.removeObject(cell, i)),
        );
        if (this.palette.isSign(o.tile)) {
          item.append(signFields("kt", name, o.sign ?? { text: "", dynamic: false }, `sign-${i}`, (sign) => this.actions.setSign(cell, i, sign)));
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
    const target = this.body.querySelector<HTMLElement>(`[data-focus-key="${focusKey}"]`) ?? this.body.querySelector<HTMLElement>("button");
    target?.focus();
  }
}

function row(text: string): HTMLElement {
  const p = document.createElement("p");
  p.className = "kt-editor__row";
  if (text) {
    const span = document.createElement("span");
    span.textContent = text;
    p.append(span);
  }
  return p;
}

/** How the object is drawn with people: a labelled select (its label names the object). */
function layerSelect(name: string, layer: Layer, focusKey: string, onChange: (layer: Layer) => void): HTMLElement {
  const select = document.createElement("select");
  select.className = "kt-editor__layer";
  select.setAttribute("aria-label", `How ${name} is drawn`);
  select.dataset.focusKey = focusKey;
  for (const [value, text] of LAYER_OPTIONS) select.append(new Option(text, value, false, value === layer));
  select.addEventListener("change", () => onChange(select.value as Layer));
  return select;
}

const LAYER_OPTIONS: readonly [Layer, string][] = [
  ["flat", "Under people"],
  ["standing", "In depth order"],
  ["overhead", "Over people"],
];

function button(text: string, label: string | null, focusKey: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "kt-editor__btn kt-editor__btn--small";
  b.textContent = text;
  if (label) b.setAttribute("aria-label", label);
  b.dataset.focusKey = focusKey;
  b.addEventListener("click", onClick);
  return b;
}
