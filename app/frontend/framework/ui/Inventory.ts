import { weaponName, withArticle, type Weapon } from "../grid/Weapons";
import type { Announcer } from "./Announcer";
import { icon } from "./icons";
import { el, weaponStats } from "./weaponParts";
import { tooltip } from "./Tooltip";

export interface InventoryOptions {
  /** The world's weapons (Framework::Weapons.for_page). */
  readonly weapons: readonly Weapon[];
  /** The kinds you've kept, oldest first. */
  readonly owned: readonly string[];
  /** The kind you hold, or null. */
  readonly holding: string | null;
  /** The world's picture of a weapon (decorative: alt ""). */
  readonly picture: (weapon: Weapon) => HTMLElement;
  readonly perform: (action: string, data: Record<string, unknown>) => void;
  readonly announcer: Announcer;
  /** A moderator here: they may give themselves things (the map channel's `gift`). */
  readonly moderator?: boolean;
}

/**
 * What you've kept (weapons, for now), shared by the worlds: a HUD button
 * (shown once you have something; it pictures what you hold) and a modal
 * dialog, themed like the world's signs, where you choose what to hold: a
 * radio group of Bare hands and each weapon, with its stats as icons read as
 * words. Choosing sends `wield`; the server's `wielded` comes back to held().
 * Moderators also see (always) "Give me every weapon" and "Give me 1,000
 * coins", which send `gift`; `gifted` comes back to receive().
 */
export class Inventory {
  readonly button: HTMLButtonElement;
  readonly dialog: HTMLDialogElement;
  private readonly owned: string[];
  private holdingKind: string | null;

  constructor(host: HTMLElement, private readonly prefix: string, private readonly options: InventoryOptions) {
    this.owned = options.owned.filter((kind) => this.weapon(kind));
    this.holdingKind = options.holding;

    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "mt-inventory-button";
    this.button.dataset.testid = "inventory";
    this.button.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the world
    this.button.addEventListener("click", () => this.open());

    this.dialog = document.createElement("dialog");
    this.dialog.className = `mt-sign mt-inventory ${prefix}-sign`;
    this.dialog.setAttribute("aria-labelledby", `${prefix}-inventory-title`);
    this.dialog.dataset.testid = "inventory-dialog";
    this.dialog.addEventListener("change", (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === `${prefix}-hold`) this.choose(input.value || null);
    });
    host.append(this.button, this.dialog);
    this.renderButton();
  }

  get holding(): string | null {
    return this.holdingKind;
  }

  open(): void {
    this.renderDialog();
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.querySelector<HTMLInputElement>("input:checked")?.focus();
  }

  /** You kept a weapon. */
  add(kind: string): void {
    if (!this.weapon(kind) || this.owned.includes(kind)) return;
    this.owned.push(kind);
    this.changed();
  }

  /** Handles the map channel's `gifted`; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    if (msg.type !== "gifted") return false;
    const kinds = Array.isArray(msg.weapons) ? msg.weapons.map(String).filter((k) => this.weapon(k)) : [];
    for (const kind of kinds) this.add(kind);
    const coins = Number(msg.coins) || 0;
    const names = kinds.map((k) => `the ${weaponName(k)}`);
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    if (list) this.options.announcer.say(`You gave yourself ${list}.`);
    else if (coins > 0) this.options.announcer.say(`You gave yourself ${coins.toLocaleString("en")} coins.`);
    else this.options.announcer.say("You already have every weapon.");
    return true;
  }

  /** The server says you hold +kind+ (or nothing). */
  held(kind: string | null): void {
    if (kind === this.holdingKind) return;
    this.holdingKind = kind;
    this.changed();
  }

  private choose(kind: string | null): void {
    this.holdingKind = kind;
    this.options.perform("wield", { weapon: kind });
    this.options.announcer.say(kind ? `You're holding the ${weaponName(kind)}.` : "Your hands are empty.");
    this.renderButton();
  }

  private changed(): void {
    this.renderButton();
    if (this.dialog.open) this.renderDialog();
  }

  private weapon(kind: string): Weapon | undefined {
    return this.options.weapons.find((w) => w.kind === kind);
  }

  private renderButton(): void {
    const held = this.holdingKind ? this.weapon(this.holdingKind) : undefined;
    this.button.hidden = this.owned.length === 0 && !this.options.moderator;
    const label = held ? `Inventory, holding ${withArticle(held.name.toLowerCase())}` : "Inventory";
    this.button.setAttribute("aria-label", label);
    tooltip(this.button, label);
    this.button.replaceChildren(held ? this.options.picture(held) : icon("bag"));
  }

  private renderDialog(): void {
    const p = this.prefix;
    const title = el("h2", "mt-sign__title", "Inventory");
    title.id = `${p}-inventory-title`;
    const group = el("fieldset", "mt-inventory__hold");
    group.append(el("legend", "mt-inventory__legend", "Hold"));
    group.append(this.choice("", "Bare hands", icon("hand"), []));
    for (const kind of this.owned) {
      const w = this.weapon(kind)!;
      group.append(this.choice(kind, w.name, this.options.picture(w), weaponStats(w)));
    }
    const close = el("form", "mt-sign__actions");
    close.setAttribute("method", "dialog");
    close.append(el("button", `${p}-button mt-sign__close`, "Close"));
    this.dialog.replaceChildren(title, group, ...(this.options.moderator ? [this.gifts()] : []), close);
  }

  /** Moderators' gifts to themselves. */
  private gifts(): HTMLElement {
    const section = el("section", "mt-inventory__gifts");
    const heading = el("h3", "mt-inventory__legend", "Moderator");
    heading.id = `${this.prefix}-inventory-gifts`;
    section.setAttribute("aria-labelledby", heading.id);
    const gift = (text: string, data: Record<string, unknown>) => {
      const button = el("button", `${this.prefix}-button`, text);
      button.type = "button";
      button.addEventListener("click", () => this.options.perform("gift", data));
      return button;
    };
    section.append(heading, gift("Give me every weapon", { weapons: true }), gift("Give me 1,000 coins", { coins: true }));
    return section;
  }

  private choice(kind: string, name: string, picture: Element, stats: HTMLElement[]): HTMLLabelElement {
    const label = el("label", "mt-inventory__item");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = `${this.prefix}-hold`;
    input.value = kind;
    input.checked = (kind || null) === this.holdingKind;
    const pic = el("span", "mt-inventory__picture");
    pic.append(picture);
    label.append(input, pic, el("span", "mt-inventory__name", name), ...stats);
    return label;
  }
}
