import { LANGUAGE_NAMES } from "../core/Languages";
import { wordCount, type LanguageWords } from "../core/Words";
import { written, type Writing } from "../core/Writing";
import { drawWritten } from "./drawWritten";

/**
 * "Words I know" (plans/2026-12-22-3-pali-world.md, Learner model): every
 * word you've met, per language spoken here, newest first, in the
 * chosen script, with its meaning and who you first heard it from, and
 * your level. For reference, not a quiz. A native modal dialog; the words
 * come from the channel (`words`) each time it opens.
 */
export class WordsDialog {
  readonly dialog: HTMLDialogElement;
  private readonly body: HTMLDivElement;
  private languages: readonly LanguageWords[] = [];

  constructor(host: HTMLElement, private writing: Writing, private readonly request: () => void) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = "pl-sheet pl-words";
    this.dialog.dataset.testid = "words";
    this.dialog.setAttribute("aria-labelledby", "pl-words-title");
    const header = document.createElement("header");
    header.className = "pl-sheet__header";
    const title = document.createElement("h2");
    title.id = "pl-words-title";
    title.className = "pl-sheet__title";
    title.textContent = "Words I know";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "pl-icon-button";
    close.setAttribute("aria-label", "Close");
    close.title = "Close";
    close.innerHTML = '<svg class="pl-icon" aria-hidden="true"><use href="#pl-icon-close"></use></svg>';
    close.addEventListener("click", () => this.dialog.close());
    header.append(title, close);
    this.body = document.createElement("div");
    this.body.className = "pl-words__body";
    this.body.setAttribute("aria-live", "polite");
    this.dialog.append(header, this.body);
    host.append(this.dialog);
  }

  open(): void {
    const loading = document.createElement("p");
    loading.className = "pl-sheet__text";
    loading.textContent = "Remembering…";
    this.body.replaceChildren(loading);
    this.dialog.showModal();
    this.request();
  }

  show(languages: readonly LanguageWords[]): void {
    this.languages = languages;
    if (this.dialog.open) this.render();
  }

  setWriting(writing: Writing): void {
    this.writing = writing;
    if (this.dialog.open && this.languages.length) this.render();
  }

  private render(): void {
    this.body.replaceChildren(...this.languages.map((language) => this.section(language)));
  }

  private section({ code, level, words }: LanguageWords): HTMLElement {
    const section = document.createElement("section");
    section.className = "pl-words__language";
    const heading = document.createElement("h3");
    heading.id = `pl-words-${code}`;
    heading.textContent = `${LANGUAGE_NAMES[code]} · level ${level} of 5`;
    const count = document.createElement("p");
    count.className = "pl-words__count";
    count.textContent = wordCount(words);
    section.append(heading, count);
    if (words.length === 0) return section;

    const table = document.createElement("table");
    table.className = "pl-words__table";
    table.setAttribute("aria-labelledby", heading.id);
    const head = table.createTHead().insertRow();
    for (const name of ["Word", "Meaning", "First heard from"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = name;
      head.append(th);
    }
    const rows = table.createTBody();
    for (const word of words) {
      const row = rows.insertRow();
      row.className = word.known ? "pl-words__row--known" : "pl-words__row--new";
      const th = document.createElement("th");
      th.scope = "row";
      const lemma = document.createElement("span");
      drawWritten(lemma, written({ text: word.lemma, reading: word.reading, lemma: word.lemma }, code, this.writing));
      th.append(lemma);
      if (!word.known) { // new words are marked with a dot; its meaning is in words for screen readers
        const dot = document.createElement("span");
        dot.className = "pl-words__new";
        dot.title = "New: you've met it, but not used it yet";
        dot.innerHTML = '<span class="mt-sr-only">(new)</span>';
        th.append(dot);
      }
      row.append(th);
      row.insertCell().textContent = word.gloss;
      row.insertCell().textContent = word.from ?? "";
    }
    section.append(table);
    return section;
  }
}
