import { weaponName, type Weapon } from "../grid/Weapons";
import type { Announcer } from "./Announcer";
import { icon } from "./icons";
import { el, weaponStats } from "./weaponParts";

export interface ShopOptions {
  /** The world's weapons (Framework::Weapons.for_page): names, stats and art. */
  readonly weapons: readonly Weapon[];
  /** The world's picture of a weapon (decorative: alt ""). */
  readonly picture: (weapon: Weapon) => HTMLElement;
  readonly perform: (action: string, data: Record<string, unknown>) => void;
  readonly announcer: Announcer;
  /** You bought a weapon: the world keeps it (the inventory). */
  readonly onBought: (kind: string) => void;
}

interface ShopState {
  x: number;
  z: number;
  coins: number;
  claimed: boolean;
  owned: string[];
  items: { kind: string; price: number }[];
}

const CLAIM = "Claim your name to buy things.";
const number = (n: number) => n.toLocaleString("en");

/**
 * A shop (plans/2026-12-19-5-shop-connection-reach.md), shared by the worlds:
 * the map channel's `shop` message opens a modal dialog, themed like the
 * world's signs, with your coins and each weapon for sale: its picture,
 * stats and price, and a Buy button (or "Owned"). Buttons you can't use yet
 * stay focusable (aria-disabled) and say why. Buying sends `buy`; `bought`
 * and `not_bought` come back.
 */
export class Shop {
  readonly dialog: HTMLDialogElement;
  private state: ShopState | null = null;

  constructor(host: HTMLElement, private readonly prefix: string, private readonly options: ShopOptions) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = `mt-sign mt-inventory mt-shop ${prefix}-sign`;
    this.dialog.setAttribute("aria-labelledby", `${prefix}-shop-title`);
    this.dialog.dataset.testid = "shop-dialog";
    this.dialog.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button[data-weapon]");
      if (button) this.buy(button.dataset.weapon!);
    });
    host.append(this.dialog);
  }

  /** Handles the map channel's shop messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "shop":
        this.state = {
          x: Number(msg.x), z: Number(msg.z), coins: Number(msg.coins) || 0, claimed: msg.claimed === true,
          owned: Array.isArray(msg.owned) ? msg.owned.map(String) : [],
          items: Array.isArray(msg.items) ? (msg.items as { kind: string; price: number }[]).map(({ kind, price }) => ({ kind: String(kind), price: Number(price) })) : [],
        };
        this.render();
        if (!this.dialog.open) this.dialog.showModal();
        this.dialog.querySelector<HTMLElement>("button[data-weapon], .mt-sign__close")?.focus();
        return true;
      case "bought": {
        const kind = String(msg.weapon);
        if (this.state) {
          this.state.coins = Number(msg.coins) || 0;
          if (!this.state.owned.includes(kind)) this.state.owned.push(kind);
          this.render();
          this.dialog.querySelector<HTMLElement>("button[data-weapon], .mt-sign__close")?.focus();
        }
        this.options.onBought(kind);
        this.options.announcer.say(`You bought the ${weaponName(kind)}. You have ${number(Number(msg.coins) || 0)} coins left.`);
        return true;
      }
      case "not_bought": {
        const kind = String(msg.weapon);
        if (this.state) {
          this.state.coins = Number(msg.coins) || 0;
          this.render();
        }
        this.options.announcer.say(this.whyNot(kind, String(msg.reason)));
        return true;
      }
    }
    return false;
  }

  private buy(kind: string): void {
    const s = this.state;
    if (!s) return;
    const item = s.items.find((i) => i.kind === kind);
    if (!item || s.owned.includes(kind)) return;
    if (!s.claimed) return this.options.announcer.say(CLAIM);
    if (s.coins < item.price) return this.options.announcer.say(this.whyNot(kind, "coins"));
    this.options.perform("buy", { x: s.x, z: s.z, weapon: kind });
  }

  private whyNot(kind: string, reason: string): string {
    const name = weaponName(kind);
    const price = this.state?.items.find((i) => i.kind === kind)?.price ?? 0;
    switch (reason) {
      case "coins": return `You need ${number(Math.max(0, price - (this.state?.coins ?? 0)))} more coins for the ${name}.`;
      case "owned": return `You already have the ${name}.`;
      case "unclaimed": return CLAIM;
      default: return "That isn't for sale here.";
    }
  }

  private render(): void {
    const s = this.state!;
    const p = this.prefix;
    const title = el("h2", "mt-sign__title", "Shop");
    title.id = `${p}-shop-title`;
    const coins = el("p", "mt-shop__coins");
    const shown = el("span", "", number(s.coins));
    shown.setAttribute("aria-hidden", "true");
    coins.append(icon("coin"), shown, el("span", "mt-sr-only", `You have ${number(s.coins)} coins.`));
    const parts: HTMLElement[] = [title, coins];
    if (!s.claimed) parts.push(el("p", "mt-shop__hint", CLAIM));

    const list = el("ul", "mt-shop__items");
    for (const item of s.items) {
      const w = this.options.weapons.find((x) => x.kind === item.kind);
      if (w) list.append(this.row(w, item.price, s));
    }
    const close = el("form", "mt-sign__actions");
    close.setAttribute("method", "dialog");
    close.append(el("button", `${p}-button mt-sign__close`, "Close"));
    this.dialog.replaceChildren(...parts, list, close);
  }

  private row(w: Weapon, price: number, s: ShopState): HTMLLIElement {
    const li = el("li", "mt-inventory__item mt-shop__item");
    const pic = el("span", "mt-inventory__picture");
    pic.append(this.options.picture(w));
    const cost = el("span", "mt-inventory__stat mt-shop__price");
    const short = el("span", "", number(price));
    short.setAttribute("aria-hidden", "true");
    cost.append(icon("coin"), short, el("span", "mt-sr-only", `, ${number(price)} coins`));
    li.append(pic, el("span", "mt-inventory__name", w.name), ...weaponStats(w), cost);
    if (s.owned.includes(w.kind)) {
      li.append(el("span", "mt-shop__owned", "Owned"));
      return li;
    }
    const button = el("button", `${this.prefix}-button mt-shop__buy`, "Buy");
    button.type = "button";
    button.dataset.weapon = w.kind;
    button.setAttribute("aria-label", `Buy the ${w.name.toLowerCase()} for ${number(price)} coins`);
    if (!s.claimed || s.coins < price) button.setAttribute("aria-disabled", "true");
    li.append(button);
    return li;
  }
}
