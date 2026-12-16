// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { Palette } from "../core/Palette";
import type { Thumbnails } from "../render/Thumbnails";
import { PalettePanel } from "./PalettePanel";

const palette = new Palette([
  { pack: "skate", model: "floor-concrete", label: "Floor concrete", kind: "floor", blocks: false },
  { pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false },
  { pack: "shop", model: "wall", label: "Wall", kind: "object", blocks: true },
  { pack: "forest", model: "plant", label: "Plant", kind: "object", blocks: false },
  { pack: "forest", model: "tree", label: "Tree", kind: "object", blocks: true },
]);
const thumbnails = { get: () => new Promise<string>(() => {}) } as unknown as Thumbnails;

describe("PalettePanel", () => {
  let root: HTMLElement;
  let panel: PalettePanel;
  let chosen: string[];

  beforeEach(() => {
    document.body.innerHTML = `<section>
      <button data-kind="floor"></button><button data-kind="object"></button>
      <select data-palette-pack></select><input data-palette-search>
      <div role="listbox" tabindex="0" data-palette-list></div><p data-floor-hint hidden></p></section>`;
    root = document.querySelector("section")!;
    panel = new PalettePanel(root, palette, thumbnails);
    chosen = [];
    panel.onChoose = (e) => chosen.push(e.model);
  });

  const list = () => root.querySelector<HTMLElement>("[data-palette-list]")!;
  const options = () => [...list().querySelectorAll("[role=option]")].map((o) => o.textContent);
  const key = (k: string) => list().dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));

  it("starts on objects with the first selected, and defaults the floor to concrete", () => {
    expect(options()).toEqual(["WallShop", "PlantForest", "TreeForest"]);
    expect(list().getAttribute("aria-activedescendant")).toBe("km-model-shop--wall");
    expect(panel.selected("floor").model).toBe("floor-concrete");
  });

  it("arrow keys, Home and End move the selection, which follows focus", () => {
    key("ArrowDown");
    key("ArrowDown");
    key("ArrowDown"); // stays on the last
    key("Home");
    key("End");
    expect(chosen).toEqual(["plant", "tree", "tree", "wall", "tree"]);
    expect(list().querySelector("[aria-selected=true]")!.textContent).toBe("TreeForest");
  });

  it("filters by pack and search", () => {
    const pack = root.querySelector<HTMLSelectElement>("[data-palette-pack]")!;
    pack.value = "forest";
    pack.dispatchEvent(new Event("change"));
    expect(options()).toEqual(["PlantForest", "TreeForest"]);
    const search = root.querySelector<HTMLInputElement>("[data-palette-search]")!;
    search.value = "tre";
    search.dispatchEvent(new Event("input"));
    expect(options()).toEqual(["TreeForest"]);
  });

  it("switches to floors and cycles with [ and ]", () => {
    const hint = root.querySelector<HTMLElement>("[data-floor-hint]")!;
    expect(hint.hidden).toBe(true);
    panel.showKind("floor");
    expect(hint.hidden).toBe(false); // the flood fill tip shows with floors
    expect(root.querySelector("[data-kind=floor]")!.getAttribute("aria-pressed")).toBe("true");
    expect(panel.cycle(1)!.model).toBe("floor-wood");
    expect(panel.cycle(1)!.model).toBe("floor-concrete"); // wraps
    expect(panel.selected("object").model).toBe("wall"); // each kind keeps its own choice
  });
});
