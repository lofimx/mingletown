import { byPlace, MARKS, type Journal, type Mark, type QuestEntry } from "../core/Journal";
import type { LanguageCode } from "../core/Languages";
import { langOf, type Writing } from "../core/Writing";
import { icon } from "../../framework/ui/icons";
import { inBoth, nextPictures } from "./nextUp";
import { el } from "./sheet";
import type { WordGloss } from "./WordGloss";

/** Every quest (the Character Screen's): what's next in those going on, stars for those done, and a "?" for each still to find; then what the marks over people's heads mean. */
export class QuestList {
  private readonly element: HTMLElement;

  constructor(host: HTMLElement, private readonly assetsUrl: string, private readonly code: LanguageCode, private readonly gloss: WordGloss) {
    this.element = el("div", { className: "pl-quests" });
    host.append(this.element, gloss.element);
  }

  show(journal: Journal, writing: Writing): void {
    const places = byPlace(journal.quests);
    this.element.replaceChildren(...places.map(([place, quests]) => {
      const known = quests.filter((q) => q.state !== "unknown");
      const unknown = quests.length - known.length;
      const done = quests.filter((q) => q.state === "done").length;
      return el("section", {},
        el("h3", { className: "pl-quests__place" }, `${place} `, el("span", { className: "pl-quests__count", ariaHidden: "true", textContent: `★ ${done}/${quests.length}` }),
          el("span", { className: "mt-sr-only", textContent: `(${done} of ${quests.length} quests finished)` })),
        el("ul", { className: "pl-quests__list" }, ...known.map((q) => this.entry(q, writing)), ...(unknown > 0 ? [this.toFind(unknown)] : [])));
    }), this.key());
  }

  private key(): HTMLElement {
    const marks = Object.entries(MARKS) as [Mark, string][];
    return el("section", {}, el("h3", { className: "pl-quests__place", textContent: "Marks over people's heads" }),
      el("ul", { className: "pl-quests__key" }, ...marks.map(([mark, means]) => {
        const picture = el("span", { className: "pl-mark", ariaHidden: "true" });
        picture.dataset.mark = mark;
        return el("li", {}, picture, el("span", { textContent: `${means.charAt(0).toUpperCase()}${means.slice(1)}.` }));
      })));
  }

  private entry(quest: QuestEntry, writing: Writing): HTMLElement {
    const lang = langOf(this.code, writing);
    const word = (w: QuestEntry["title"][number]) => (w.gloss ? this.gloss.button(w, this.code) : document.createTextNode(w.text));
    const li = el("li", { className: `pl-quests__quest pl-quests__quest--${quest.state}` });
    li.dataset.quest = quest.id;
    const badge = el("span", { className: "pl-quests__badge", ariaHidden: "true" });
    if (quest.state === "done") badge.textContent = "★";
    else badge.append(quest.reading ? icon("book") : "!");
    const [done, of] = quest.progress;
    const progress = quest.state === "done" ? "finished" : `${done} of ${of} steps done`;
    const words = el("div", { className: "pl-quests__words" },
      el("p", { className: "pl-quests__title" }, ...inBoth(quest.title, quest.name ?? "", lang, word), el("span", { className: "mt-sr-only", textContent: `: ${progress}` })));
    if (quest.state === "current") words.append(el("p", { className: "pl-quests__steps", ariaHidden: "true", textContent: "★".repeat(done) + "☆".repeat(Math.max(0, of - done)) }));
    if (quest.next?.hint) words.append(el("p", { className: "pl-quests__hint" }, ...inBoth(quest.next.words, quest.next.hint, lang, word)));
    const pictures = quest.next ? nextPictures(quest.next, this.assetsUrl, 48)
      : quest.trophies.map((t) => el("img", { src: `${this.assetsUrl}/${t.picture}`, alt: "", width: 48, height: 48 }));
    li.append(badge, words, el("span", { className: "pl-quests__pictures" }, ...pictures));
    return li;
  }

  private toFind(count: number): HTMLElement {
    return el("li", { className: "pl-quests__unknown" },
      ...Array.from({ length: count }, () => el("span", { className: "pl-quests__secret", ariaHidden: "true", textContent: "?" })),
      el("span", { className: "mt-sr-only", textContent: count === 1 ? "One quest still to find" : `${count} quests still to find` }));
  }
}
