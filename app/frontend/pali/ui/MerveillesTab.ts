import { MERVEILLES, pictureOf, type Merveille } from "../core/Merveilles";
import type { Studio } from "../render/Studio";
import { MerveilleCard } from "./MerveilleCard";
import { bouton, el } from "./sheet";

/**
 * The Character Screen's merveilles (in the dream realm): the one you
 * chose, close up, with a button to have it follow you; and all you have,
 * to choose from, with a place kept for each you haven't.
 */
export class MerveillesTab {
  private readonly count = el("p", { className: "pl-merveilles__count" });
  private readonly list = el("ul", { className: "pl-merveilles__list" });
  private readonly card: MerveilleCard;
  private readonly follow = bouton("Suis-moi", "Follow me", () => this.chosen && this.onFollow(this.companion === this.chosen.key ? null : this.chosen.key), true);
  private readonly close = el("div", { className: "pl-merveilles__chosen", hidden: true });
  private owned: readonly Merveille[] = [];
  private companion: string | null = null;
  private chosen: Merveille | null = null;
  /** A merveille (its key) should follow you, or none. */
  onFollow: (key: string | null) => void = () => {};

  constructor(panel: HTMLElement, studio: Studio | null, private readonly assetsUrl: string, hear: ((text: string) => void) | null) {
    this.card = new MerveilleCard(studio, assetsUrl, hear);
    this.list.setAttribute("aria-label", "Tes merveilles");
    this.list.lang = "fr";
    this.close.append(this.card.element, this.follow);
    panel.replaceChildren(this.count, this.close, this.list);
  }

  show(owned: readonly Merveille[], companion: string | null): void {
    this.owned = owned;
    this.companion = companion;
    this.count.replaceChildren(el("strong", { textContent: String(owned.length) }), ` sur ${MERVEILLES.length}`, ...(owned.length === 0 ? [". The underground train gives one each trip."] : []));
    this.list.replaceChildren(...owned.map((m) => {
      const choose = el("button", { type: "button", className: "pl-merveilles__one", title: m.name }, el("img", { src: `${this.assetsUrl}/${pictureOf(m)}`, alt: "", width: 64, height: 64, loading: "lazy" }), el("span", { lang: "fr", textContent: m.name }), el("span", { className: "mt-sr-only", textContent: ` (${m.en})` }));
      choose.dataset.merveille = m.key;
      choose.addEventListener("click", () => this.choose(m));
      return el("li", {}, choose);
    }), ...Array.from({ length: MERVEILLES.length - owned.length }, () => {
      const secret = el("li", { className: "pl-merveilles__secret", textContent: "?" });
      secret.setAttribute("aria-hidden", "true");
      return secret;
    }));
    const chosen = this.chosen ?? owned.find((m) => m.key === companion) ?? owned.at(-1);
    if (chosen) this.choose(chosen);
  }

  /** The tab's on show: its picture is drawn again. */
  resume(): void {
    this.card.resume();
  }

  private choose(m: Merveille): void {
    if (this.chosen !== m) this.card.show(m);
    this.chosen = m;
    this.close.hidden = false;
    this.follow.setAttribute("aria-pressed", String(this.companion === m.key));
    for (const b of this.list.querySelectorAll<HTMLElement>("button")) b.setAttribute("aria-pressed", String(b.dataset.merveille === m.key));
  }
}
