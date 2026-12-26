import { type Token } from "../core/Conversation";
import { lemmaReading, romaji } from "../core/Japanese";
import type { LanguageCode } from "../core/Languages";
import { written, type Writing, type Written } from "../core/Writing";
import { drawWritten, runNodes } from "./drawWritten";

/**
 * Words you can look up: each is a button, opening its gloss (the word, a
 * Japanese word's reading and rōmaji, dictionary form, meaning, grammar) in
 * a popover. The popover (+element+) goes in the same dialog as the words;
 * each dialog has its own, told apart by +id+. Escape closes it, and focus
 * goes back to the word.
 */
export class WordGloss {
  readonly element: HTMLDivElement;
  private readonly words = new WeakMap<HTMLButtonElement, { token: Token; code: LanguageCode }>();
  private from: HTMLButtonElement | null = null;

  constructor(
    private readonly id: string,
    private readonly writing: () => Writing,
    /** A word with a dictionary form was looked up: the learner model counts it. */
    private readonly onLookedUp: (language: LanguageCode, lemma: string) => void,
  ) {
    this.element = el("div", "pl-gloss");
    this.element.popover = "auto";
    this.element.id = id;
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-labelledby", `${id}-word`);
    this.element.tabIndex = -1;
    this.element.dataset.testid = "gloss";
    this.element.addEventListener("toggle", (e) => {
      if ((e as ToggleEvent).newState === "open") return;
      this.from?.setAttribute("aria-expanded", "false");
      if (this.element.contains(document.activeElement) || document.activeElement === this.element) this.from?.focus();
      this.from = null;
    });
  }

  /** +token+ as a button that opens its gloss. */
  button(token: Token, code: LanguageCode): HTMLButtonElement {
    const word = el("button", "pl-word");
    word.type = "button";
    word.append(...runNodes(written(token, code, this.writing()).runs));
    word.setAttribute("aria-haspopup", "dialog");
    word.setAttribute("aria-expanded", "false");
    word.setAttribute("aria-controls", this.id);
    word.addEventListener("click", () => this.toggle(word));
    this.words.set(word, { token, code });
    return word;
  }

  close(): void {
    if (this.element.matches(":popover-open")) this.element.hidePopover();
  }

  private toggle(word: HTMLButtonElement): void {
    if (this.from === word && this.element.matches(":popover-open")) return this.element.hidePopover();
    const { token, code } = this.words.get(word)!;
    this.element.replaceChildren(...this.contents(token, code));

    if (this.from !== word && token.lemma) this.onLookedUp(code, token.lemma);
    this.from?.setAttribute("aria-expanded", "false");
    this.from = word;
    word.setAttribute("aria-expanded", "true");
    if (!this.element.matches(":popover-open")) this.element.showPopover();
    this.placeBy(word);
    this.element.focus();
  }

  private contents(token: Token, code: LanguageCode): HTMLElement[] {
    const writing = this.writing();
    const heading = el("p", "pl-gloss__word");
    heading.id = `${this.id}-word`;
    drawWritten(heading, written(token, code, writing));
    const list = el("dl", "pl-gloss__facts");
    const fact = (term: string, value: string | Written | null) => {
      if (!value) return;
      const dt = el("dt");
      dt.textContent = term;
      const dd = el("dd");
      if (typeof value === "string") dd.textContent = value;
      else drawWritten(dd, value);
      list.append(dt, dd);
    };
    if (token.reading) {
      fact("Reading", { runs: [{ text: token.reading, ruby: null }], text: token.reading, lang: "ja" });
      if (writing.ja !== "latn") fact("Rōmaji", { runs: [{ text: romaji(token.reading, token.grammar), ruby: null }], text: "", lang: "ja-Latn" });
    }
    if (token.lemma) {
      const reading = code === "ja" ? lemmaReading(token.lemma, token.text, token.reading) : null;
      fact("Dictionary form", written({ text: token.lemma, reading, lemma: token.lemma }, code, writing));
    }
    fact("Meaning", token.gloss);
    fact("Grammar", token.grammar);
    return [heading, list];
  }

  /** Above the word, or below it where there's no room; always on the screen. */
  private placeBy(word: HTMLButtonElement): void {
    const at = word.getBoundingClientRect();
    const box = this.element.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - box.width - 8, at.left + at.width / 2 - box.width / 2));
    const above = at.top - box.height - 8;
    this.element.style.left = `${left}px`;
    this.element.style.top = `${above >= 8 ? above : at.bottom + 8}px`;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  return element;
}
