import type { Next } from "../core/Journal";
import { inBoth, nextPictures } from "./nextUp";
import { el } from "./sheet";

/** On the HUD: a picture of who or what comes next, and a hint; it opens your quests. Hidden when there's nothing to do. */
export class NextHint {
  readonly button = el("button", { type: "button", className: "pl-next", hidden: true });

  constructor(host: HTMLElement, private readonly assetsUrl: string, private readonly lang: string, onOpen: () => void) {
    this.button.dataset.testid = "next-hint";
    this.button.setAttribute("aria-haspopup", "dialog");
    this.button.addEventListener("click", onOpen);
    host.append(this.button);
  }

  show(next: Next | null): void {
    this.button.hidden = !next?.hint;
    if (!next?.hint) return;
    this.button.title = next.hint;
    this.button.replaceChildren(
      el("span", { className: "pl-next__pictures" }, ...nextPictures(next, this.assetsUrl, 40)),
      el("span", { className: "pl-next__words" }, ...inBoth(next.words, next.hint, this.lang)),
    );
  }
}
