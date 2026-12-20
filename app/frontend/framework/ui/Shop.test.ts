// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Weapon } from "../grid/Weapons";
import { Announcer } from "./Announcer";
import { Shop } from "./Shop";

const WEAPONS: Weapon[] = [
  { kind: "sword", name: "Sword", toHit: 0.15, reach: 0.25, art: "dungeon:104" },
  { kind: "dagger", name: "Dagger", toHit: 0.1, reach: 0, art: "dungeon:103" },
  { kind: "long_sword", name: "Long sword", toHit: 0.2, reach: 0.5, art: "dungeon:106" },
];
const ITEMS = [
  { kind: "dagger", price: 400 }, { kind: "sword", price: 800 }, { kind: "long_sword", price: 2000 },
];
const shopMsg = (extra: Record<string, unknown> = {}) => ({ type: "shop", x: 3, z: 2, coins: 900, claimed: true, owned: ["dagger"], items: ITEMS, ...extra });

describe("Shop", () => {
  let host: HTMLElement;
  let announcer: Announcer;
  let sent: [string, Record<string, unknown>][];
  let bought: string[];
  let shop: Shop;
  const picture = (w: Weapon) => Object.assign(document.createElement("img"), { alt: "", src: `/${w.kind}.png` });
  const spoken = () => {
    vi.advanceTimersByTime(60);
    return announcer.element.textContent;
  };
  const rows = () => [...shop.dialog.querySelectorAll<HTMLElement>(".mt-shop__item")];
  const buyButton = (kind: string) => shop.dialog.querySelector<HTMLButtonElement>(`button[data-weapon=${kind}]`);
  /** What a screen reader hears for an element (without what's aria-hidden). */
  const heard = (node: Element) => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[aria-hidden=true]").forEach((n) => n.remove());
    return copy.textContent!.replace(/\s+/g, " ").trim();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.replaceChildren(host);
    announcer = new Announcer(host);
    sent = [];
    bought = [];
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    shop = new Shop(host, "kt", { weapons: WEAPONS, picture, perform: (a, d) => sent.push([a, d]), announcer, onBought: (k) => bought.push(k) });
  });

  it("opens on the server's shop message: your coins, and the weapons in its order, with stats and prices", () => {
    expect(shop.receive(shopMsg())).toBe(true);
    expect(shop.dialog.open).toBe(true);
    expect(shop.dialog.querySelector("h2")!.textContent).toBe("Shop");
    expect(heard(shop.dialog.querySelector(".mt-shop__coins")!)).toBe("You have 900 coins.");
    expect(rows().map((r) => r.querySelector(".mt-inventory__name")!.textContent)).toEqual(["Dagger", "Sword", "Long sword"]);
    expect(heard(rows()[1])).toContain("Sword, 15% likelier to hit, reaches a quarter of a cell further, 800 coins");
    expect(rows()[1].querySelector("img")!.getAttribute("src")).toBe("/sword.png");
  });

  it("what you own says so; what you can buy has a Buy button that sends buy", () => {
    shop.receive(shopMsg());
    expect(buyButton("dagger")).toBeNull();
    expect(heard(rows()[0])).toContain("Owned");
    const sword = buyButton("sword")!;
    expect(sword.getAttribute("aria-label")).toBe("Buy the sword for 800 coins");
    expect(sword.getAttribute("aria-disabled")).toBeNull();
    sword.click();
    expect(sent).toEqual([["buy", { x: 3, z: 2, weapon: "sword" }]]);
  });

  it("what you can't afford stays focusable, but says why instead of buying", () => {
    shop.receive(shopMsg());
    const long = buyButton("long_sword")!;
    expect(long.getAttribute("aria-disabled")).toBe("true");
    long.click();
    expect(sent).toEqual([]);
    expect(spoken()).toBe("You need 1,100 more coins for the long sword.");
  });

  it("an unclaimed name can look but not buy", () => {
    shop.receive(shopMsg({ claimed: false, owned: [] }));
    expect(shop.dialog.textContent).toContain("Claim your name to buy things.");
    buyButton("dagger")!.click();
    expect(sent).toEqual([]);
    expect(spoken()).toBe("Claim your name to buy things.");
  });

  it("bought: the coins go down, it's owned, the world keeps it, and you hear it", () => {
    shop.receive(shopMsg());
    expect(shop.receive({ type: "bought", weapon: "sword", coins: 100 })).toBe(true);
    expect(bought).toEqual(["sword"]);
    expect(heard(shop.dialog.querySelector(".mt-shop__coins")!)).toBe("You have 100 coins.");
    expect(buyButton("sword")).toBeNull();
    expect(spoken()).toBe("You bought the sword. You have 100 coins left.");
  });

  it("not bought: says why", () => {
    shop.receive(shopMsg());
    shop.receive({ type: "not_bought", weapon: "sword", reason: "coins", coins: 300 });
    expect(spoken()).toBe("You need 500 more coins for the sword.");
    expect(heard(shop.dialog.querySelector(".mt-shop__coins")!)).toBe("You have 300 coins.");
    shop.receive({ type: "not_bought", weapon: "dagger", reason: "owned", coins: 300 });
    expect(spoken()).toBe("You already have the dagger.");
  });

  it("leaves other messages alone", () => {
    expect(shop.receive({ type: "found" })).toBe(false);
  });
});
