// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { EditableMap } from "../core/EditableMap";
import { Palette } from "../core/Palette";
import { Inspector, type InspectorActions } from "./Inspector";

const palette = new Palette([{ pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false }]);
const map = EditableMap.fromMapData({ width: 4, height: 4, spawn: { x: 0, z: 0 }, ground: [{ pack: "shop", model: "floor-wood", x: 1, z: 1, rot: 0 }] });
const noop = new Proxy({}, { get: () => () => {} }) as InspectorActions;

describe("Inspector", () => {
  let store: Map<string, string>;
  const storage = () => ({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  const root = () => document.querySelector<HTMLElement>("section")!;
  const toggle = () => document.querySelector<HTMLButtonElement>("[data-inspector-toggle]")!;
  const body = () => document.querySelector<HTMLElement>("[data-inspector-body]")!;

  beforeEach(() => {
    store = new Map();
    document.body.innerHTML = `<section><h2><button data-inspector-toggle aria-expanded="true">Cell <span data-inspector-cell></span></button></h2>
      <div data-inspector-body></div></section>`;
  });

  it("collapses to its heading and remembers that", () => {
    const inspector = new Inspector(root(), palette, noop, (s) => s, storage());
    inspector.render(map, { x: 1, z: 1 });
    expect(body().textContent).toContain("Floor: Floor wood (Shop)");

    toggle().click();
    expect([body().hidden, toggle().getAttribute("aria-expanded"), root().hasAttribute("data-collapsed")]).toEqual([true, "false", true]);
    expect(document.querySelector("[data-inspector-cell]")!.textContent).toBe("1, 1"); // the heading still says which cell

    toggle().replaceWith(toggle().cloneNode(true)); // a fresh page: drop the first inspector's listener
    new Inspector(root(), palette, noop, (s) => s, storage()); // e.g. the next visit
    expect(body().hidden).toBe(true);
    toggle().click();
    expect([body().hidden, toggle().getAttribute("aria-expanded")]).toEqual([false, "true"]);
  });

  it("a banner is a sign: its text and switch change the map", () => {
    const signs = new Palette([
      { pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false },
      { pack: "dungeon", model: "banner", label: "Banner", kind: "object", blocks: true, use: "sign" },
    ]);
    const changes: unknown[] = [];
    const actions = new Proxy({}, { get: (_, name) => name === "setSign" ? (_c: unknown, i: number, sign: unknown) => changes.push([i, sign]) : () => {} }) as InspectorActions;
    const withBanner = map.addObject(1, 1, { pack: "dungeon", model: "banner" }, true);
    new Inspector(root(), signs, actions, (s) => s, storage()).render(withBanner, { x: 1, z: 1 });
    const text = body().querySelector("textarea")!;
    expect(body().querySelector(`label[for="${text.id}"]`)?.textContent).toBe("What the banner says");
    text.value = "Welcome";
    text.dispatchEvent(new Event("change"));
    expect(changes).toEqual([[0, { text: "Welcome", dynamic: false }]]);
  });

  it("Security is someone to talk to: the inspector sets what they say, and nothing else", () => {
    const palette = new Palette([
      { pack: "shop", model: "floor-wood", label: "Floor wood", kind: "floor", blocks: false },
      { pack: "characters", model: "character-male-c", label: "Security", kind: "object", blocks: true, use: "npc" },
    ]);
    const changes: unknown[] = [];
    const actions = new Proxy({}, { get: (_, name) => name === "setSign" ? (_c: unknown, i: number, sign: unknown) => changes.push([i, sign]) : () => {} }) as InspectorActions;
    const withSecurity = map.addObject(1, 1, { pack: "characters", model: "character-male-c" }, true);
    new Inspector(root(), palette, actions, (s) => s, storage()).render(withSecurity, { x: 1, z: 1 });
    const text = body().querySelector("textarea")!;
    expect(body().querySelector(`label[for="${text.id}"]`)?.textContent).toBe("What Security says");
    expect(body().querySelector(".km-editor__sign [role=switch]")).toBeNull();
    text.value = "Hello!";
    text.dispatchEvent(new Event("change"));
    expect(changes).toEqual([[0, { text: "Hello!", dynamic: false }]]);
  });
});
