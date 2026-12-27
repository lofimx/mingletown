import type { Story } from "../core/Library";
import { bouton, el, inEnglish, sheet } from "./sheet";

/**
 * A story read page by page, in simple French, with English to unfold and,
 * where the browser can speak it, a voice. Its last page asks what it was
 * about; getting there is having read it (onFinished).
 */
export class StoryDialog {
  readonly dialog: HTMLDialogElement;
  private readonly page: HTMLElement;
  private readonly count: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly next: HTMLButtonElement;
  private at = 0;
  onFinished: () => void = () => {};

  constructor(host: HTMLElement, private readonly story: Story, private readonly voice: { speak(text: string): void; stop(): void } | null) {
    const { dialog, heading } = sheet(host, "story", story.title);
    this.dialog = dialog;
    heading.lang = "fr";
    this.page = el("div", { className: "pl-shop__page" });
    this.page.setAttribute("aria-live", "polite");
    this.count = el("p", { className: "pl-shop__count", lang: "fr" });
    this.back = bouton("Retour", "Back", () => this.turn(-1), true);
    this.next = bouton("Suivant", "Next", () => this.turn(1));
    const buttons = el("div", { className: "pl-shop__buttons" }, this.back, this.next);
    if (voice) buttons.append(bouton("Écouter", "Listen", () => voice.speak(this.french()), true));
    buttons.append(bouton("Fermer le livre", "Close the book", () => dialog.close(), true));
    dialog.append(el("p", { className: "pl-sheet__text", lang: "fr", textContent: story.author }), this.page, this.count, buttons);
    dialog.addEventListener("close", () => voice?.stop());
  }

  open(): void {
    this.at = 0;
    this.render();
    if (!this.dialog.open) this.dialog.showModal();
    this.next.focus();
  }

  private get last(): number {
    return this.story.pages.length; // the question's page
  }

  private french(): string {
    return this.story.pages[this.at]?.french ?? this.story.question;
  }

  private turn(by: number): void {
    this.voice?.stop();
    this.at = Math.min(this.last, Math.max(0, this.at + by));
    this.render();
    if (this.at === this.last) {
      this.onFinished();
      if (by > 0) this.back.focus(); // Next has gone
    } else if (this.at === 0) this.next.focus();
  }

  private render(): void {
    const english = this.story.pages[this.at]?.english ?? this.story.question_english;
    const ended = this.at === this.last;
    this.page.replaceChildren(el("p", { className: "pl-shop__french", lang: "fr", textContent: this.french() }), inEnglish(english),
      ...(ended ? [el("p", { className: "pl-sheet__text", textContent: "There's paper on the easel, if you'd like to draw your answer, or write it." })] : []));
    this.count.textContent = ended ? "Fin" : `Page ${this.at + 1} sur ${this.last}`;
    this.back.hidden = this.at === 0;
    this.next.hidden = ended;
  }
}
