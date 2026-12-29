import { Reading, TRIES, type CastleBook } from "../../core/CastleBooks";
import type { Stage, Studio } from "../../render/Studio";
import type { PanelEars } from "../ConversationPanel";
import { bouton, el, inEnglish, inFrench, sheet, statusLine } from "../sheet";
import { speakButton } from "./speakButton";

export interface Said {
  readonly book: string;
  readonly page: number;
  readonly text?: string;
  readonly typed?: boolean;
  readonly given_up?: boolean;
}

const PRAISE = ["Bravo !", "Très bien !", "Super !", "Magnifique !"];

/**
 * The castle's armchair: its books on the shelf, by colour, and the one
 * you're reading: a page at a time, a few big words and their picture in
 * 3D. You read it aloud (or type it), and it turns to the next one. It's
 * very easily pleased; after two tries you may go on anyway, and a book
 * read before has nothing to prove.
 */
export class LibraryDialog {
  readonly dialog: HTMLDialogElement;
  private readonly heading: HTMLHeadingElement;
  private readonly shelf = el("div", { className: "pl-castle__books" });
  private readonly reader = el("div", { className: "pl-castle__reader", hidden: true });
  private readonly canvas = el("canvas", { className: "pl-castle__scene" });
  private readonly text = el("p", { className: "pl-castle__text", lang: "fr", tabIndex: -1 });
  private readonly english = el("div");
  private readonly count = el("p", { className: "pl-shop__count", lang: "fr" });
  private readonly input = el("input", { id: "pl-book-typed", className: "pl-talk__input", lang: "fr", autocomplete: "off", spellcheck: false, maxLength: 300 });
  private readonly status = statusLine();
  private readonly back: HTMLButtonElement;
  private readonly next: HTMLButtonElement;
  private readonly speak: ReturnType<typeof speakButton>;
  private readonly stage: Stage | null;
  private reading: Reading | null = null;
  /** You said (or typed) a page, or are going on without. */
  onRead: (said: Said) => void = () => {};

  constructor(host: HTMLElement, studio: Studio | null, ears: PanelEars | null, private readonly voice: { speak(text: string): void; stop(): void } | null) {
    const { dialog, heading } = sheet(host, "library", "Les livres");
    this.dialog = dialog;
    this.heading = heading;
    heading.tabIndex = -1;
    this.canvas.setAttribute("aria-hidden", "true"); // the words say it
    this.stage = studio?.stage(this.canvas) ?? null;
    this.canvas.hidden = !this.stage;
    this.text.setAttribute("aria-live", "polite");
    this.speak = speakButton(ears, "Je lis !", "Read it aloud", (text) => this.say({ text }), (words, wrong) => {
      this.status.textContent = words;
      if (wrong) this.missed();
    }, () => ({ source: "book", expected: this.reading?.page.text ?? "" }));
    this.back = bouton("Retour", "Back a page", () => this.turn(-1), true);
    this.next = bouton("Continuer", "Go on", () => this.goOn());
    const buttons = el("div", { className: "pl-shop__buttons" });
    if (this.speak) buttons.append(this.speak.button);
    if (voice) buttons.append(bouton("Écouter", "Listen", () => voice.speak(this.reading?.page.text ?? ""), true));
    buttons.append(this.next, this.back);
    const form = el("form", { className: "pl-talk__form" }, inFrench(el("label", { htmlFor: this.input.id, className: "pl-talk__label", textContent: "Ou écris-la" }), "Or type it"), this.input,
      inFrench(el("button", { type: "submit", className: "pl-button pl-button--quiet", textContent: "Envoyer" }), "Send"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (this.input.value.trim()) this.say({ text: this.input.value, typed: true });
    });
    this.reader.append(this.canvas, this.text, this.english, this.count, buttons, this.status, form);
    dialog.append(this.shelf, this.reader, el("div", { className: "pl-shop__buttons" }, bouton("Les autres livres", "The other books", () => this.showShelf(), true), bouton("Fermer", "Close", () => dialog.close(), true)));
    dialog.addEventListener("close", () => this.quiet());
  }

  /** The shelf's books have come: to choose from. */
  show(books: readonly CastleBook[]): void {
    this.shelf.replaceChildren(...books.map((book) => {
      const button = el("button", { type: "button", className: "pl-castle__book" }, el("span", { lang: "fr", textContent: book.title }));
      button.dataset.book = book.id;
      button.dataset.colour = book.colour;
      if (book.owned) button.append(el("span", { className: "pl-castle__done", textContent: "★" }), el("span", { className: "mt-sr-only", textContent: " (read)" }));
      button.addEventListener("click", () => this.begin(book));
      return button;
    }));
    this.showShelf();
    if (!this.dialog.open) this.dialog.showModal();
    this.shelf.querySelector("button")?.focus();
  }

  /** What came of reading a page: on to the next, once it's said; at the end, +ended+. */
  answered({ book, page, read, ended }: { book: string; page: number; read: boolean; ended: boolean }): void {
    const r = this.reading;
    if (!r || r.book.id !== book || r.at !== page) return;
    if (!read) {
      this.status.textContent = "Almost! Try once more: say it slowly, or listen to it first.";
      return this.missed();
    }
    if (ended) {
      this.dialog.close();
      return;
    }
    this.reading = r.heard();
    this.turn(1);
    this.status.replaceChildren(el("span", { lang: "fr", textContent: PRAISE[page % PRAISE.length] }));
  }

  private begin(book: CastleBook): void {
    this.reading = Reading.of(book);
    this.shelf.hidden = true;
    this.reader.hidden = false;
    this.heading.textContent = book.title;
    inFrench(this.heading, book.author);
    this.status.textContent = "";
    this.render();
    this.text.focus();
  }

  private showShelf(): void {
    this.quiet();
    this.reading = null;
    this.reader.hidden = true;
    this.shelf.hidden = false;
    this.heading.textContent = "Les livres";
    inFrench(this.heading, "The books");
    if (this.dialog.open) this.heading.focus();
  }

  private say(said: { text: string; typed?: boolean }): void {
    if (this.reading) this.onRead({ book: this.reading.book.id, page: this.reading.at, ...said });
  }

  private goOn(): void {
    if (this.reading) this.onRead({ book: this.reading.book.id, page: this.reading.at, given_up: true });
  }

  private missed(): void {
    if (!this.reading) return;
    this.reading = this.reading.missed();
    this.next.hidden = !this.reading.mayGoOn;
    if (this.reading.tries === TRIES) this.status.textContent += " Or go on: you did well to try.";
  }

  private turn(by: number): void {
    if (!this.reading) return;
    this.quiet();
    this.reading = this.reading.turned(by);
    this.status.textContent = "";
    this.render();
  }

  private render(): void {
    const { page, at, book, mayGoOn, last } = this.reading!;
    this.text.textContent = page.text;
    this.english.replaceChildren(inEnglish(page.english));
    this.count.textContent = `Page ${at + 1} sur ${book.pages.length}`;
    this.input.value = "";
    this.back.hidden = at === 0;
    this.next.hidden = !mayGoOn;
    this.next.textContent = last ? "Fin" : "Continuer";
    this.next.title = last ? "The end" : "Go on";
    void this.stage?.compose(page.scene);
  }

  private quiet(): void {
    this.voice?.stop();
    this.speak?.cancel();
  }
}
