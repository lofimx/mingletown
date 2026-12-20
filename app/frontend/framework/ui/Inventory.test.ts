// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Weapon } from "../grid/Weapons";
import { Announcer } from "./Announcer";
import { Inventory } from "./Inventory";

const WEAPONS: Weapon[] = [
  { kind: "sword", name: "Sword", toHit: 0.15, reach: 0.25, art: "dungeon:104" },
  { kind: "bow", name: "Bow", toHit: 0, reach: 3, art: "town:118" },
];

describe("Inventory", () => {
  let host: HTMLElement;
  let announcer: Announcer;
  let sent: [string, Record<string, unknown>][];
  const picture = (w: Weapon) => Object.assign(document.createElement("img"), { alt: "", src: `/${w.kind}.png` });
  const make = (owned: string[], holding: string | null = null, moderator = false) =>
    new Inventory(host, "kt", { weapons: WEAPONS, owned, holding, picture, perform: (a, d) => sent.push([a, d]), announcer, moderator });
  const spoken = () => {
    vi.advanceTimersByTime(60);
    return announcer.element.textContent;
  };
  const radios = (inv: Inventory) => [...inv.dialog.querySelectorAll<HTMLInputElement>("input[type=radio]")];
  /** A choice's label as a screen reader hears it (without what's aria-hidden). */
  const labelOf = (input: HTMLInputElement) => {
    const label = input.closest("label")!.cloneNode(true) as HTMLElement;
    label.querySelectorAll("[aria-hidden=true]").forEach((n) => n.remove());
    return label.textContent!.trim();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.replaceChildren(host);
    announcer = new Announcer(host);
    sent = [];
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  });

  it("the button shows once you have something, with what you hold", () => {
    const inv = make([]);
    expect(inv.button.hidden).toBe(true);
    inv.add("sword");
    expect(inv.button.hidden).toBe(false);
    expect(inv.button.getAttribute("aria-label")).toBe("Inventory");
    expect(inv.button.querySelector("svg[data-icon=bag]")).not.toBeNull();
    inv.held("sword");
    expect(inv.button.getAttribute("aria-label")).toBe("Inventory, holding a sword");
    expect([inv.button.dataset.tooltip, inv.button.title]).toEqual(["Inventory, holding a sword", ""]); // the HUD's tooltip
    expect(inv.button.querySelector("img[src='/sword.png']")).not.toBeNull();
  });

  it("lists what you have, with stats as icons read as words, and holds one", () => {
    const inv = make(["sword", "bow"], "sword");
    inv.button.click();
    expect(inv.dialog.open).toBe(true);
    expect(inv.dialog.querySelector("legend")!.textContent).toBe("Hold");
    const [bare, sword, bow] = radios(inv);
    expect(labelOf(bare)).toBe("Bare hands");
    expect(labelOf(sword)).toBe("Sword, 15% likelier to hit, reaches a quarter of a cell further");
    expect(sword.closest("label")!.querySelector("svg[data-icon=target][aria-hidden=true]")).not.toBeNull();
    expect(labelOf(bow)).toBe("Bow, reaches 3 cells further");
    expect(sword.checked).toBe(true);

    bow.checked = true;
    bow.dispatchEvent(new Event("change", { bubbles: true }));
    expect(sent).toEqual([["wield", { weapon: "bow" }]]);
    expect(inv.holding).toBe("bow");
    expect(spoken()).toBe("You're holding the bow.");

    bare.checked = true;
    bare.dispatchEvent(new Event("change", { bubbles: true }));
    expect(sent.at(-1)).toEqual(["wield", { weapon: null }]);
    expect(spoken()).toBe("Your hands are empty.");
  });

  it("keeps up with finds and the server", () => {
    const inv = make(["sword"]);
    inv.button.click();
    inv.add("bow");
    inv.add("bow");
    expect(radios(inv)).toHaveLength(3);
    inv.held("bow");
    expect(radios(inv)[2].checked).toBe(true);
    inv.add("banana");
    expect(radios(inv)).toHaveLength(3);
  });

  it("moderators always see the button, and can give themselves every weapon or coins", () => {
    const inv = make([], null, true);
    expect(inv.button.hidden).toBe(false);
    inv.open();
    const gifts = [...inv.dialog.querySelectorAll<HTMLButtonElement>(".mt-inventory__gifts button")];
    expect(gifts.map((b) => b.textContent)).toEqual(["Give me every weapon", "Give me 1,000 coins"]);
    gifts[0].click();
    gifts[1].click();
    expect(sent).toEqual([["gift", { weapons: true }], ["gift", { coins: true }]]);

    expect(inv.receive({ type: "gifted", weapons: ["sword", "bow"], coins: 0 })).toBe(true);
    expect(radios(inv).map((r) => r.value)).toEqual(["", "sword", "bow"]);
    expect(spoken()).toBe("You gave yourself the sword and the bow.");
    inv.receive({ type: "gifted", weapons: [], coins: 1000 });
    expect(spoken()).toBe("You gave yourself 1,000 coins.");
    inv.receive({ type: "gifted", weapons: [], coins: 0 });
    expect(spoken()).toBe("You already have every weapon.");
  });

  it("others don't see the gifts", () => {
    const inv = make(["sword"]);
    inv.open();
    expect(inv.dialog.querySelector(".mt-inventory__gifts")).toBeNull();
    expect(inv.receive({ type: "found" })).toBe(false);
  });
});
