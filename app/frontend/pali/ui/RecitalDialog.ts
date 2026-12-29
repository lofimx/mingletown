import { keepsRecordings } from "../speech/Ears";
import { recitedWords, shopTrouble, type Passage, type Recited } from "../core/Library";
import { bouton, el, inEnglish, inFrench, sheet, statusLine } from "./sheet";

/** The microphone: one take, as a WAV (speech/Recorder). */
export interface Stage {
  readonly recording: boolean;
  start(onLimit: () => void): Promise<void>;
  stop(): Promise<Blob>;
  cancel(): void;
}

/**
 * On the stage: choose a passage, and read it aloud to the crowd, or type
 * it. What reading aloud does with your voice is said before you begin.
 */
export class RecitalDialog {
  readonly dialog: HTMLDialogElement;
  private readonly read: HTMLButtonElement;
  private readonly typed: HTMLTextAreaElement;
  private readonly status = statusLine();
  private readonly text = el("div", { className: "pl-shop__page" });
  private passage: Passage;
  private busy = false;
  /** Performs +take+ (a recording, or the passage typed); rejects with a word for shopTrouble. */
  perform: (passage: Passage, take: { audio: Blob } | { text: string }) => Promise<Recited> = () => Promise.reject(new Error("unavailable"));
  onDone: (result: Recited) => void = () => {};

  constructor(host: HTMLElement, passages: readonly Passage[], private readonly stage: Stage | null) {
    const { dialog, heading } = sheet(host, "recital", "Lire au public");
    inFrench(heading, "Read to the crowd");
    this.dialog = dialog;
    this.passage = passages[0];

    const choices = el("fieldset", { className: "pl-shop__choices" }, el("legend", { lang: "fr", title: "Choose something to read", textContent: "Choisis un texte" }), ...passages.map((p, i) => {
      const radio = el("input", { type: "radio", name: "pl-passage", value: p.id, checked: i === 0 });
      radio.addEventListener("change", () => this.choose(p));
      return el("label", {}, radio, el("span", {}, el("span", { lang: "fr", textContent: p.title }), el("span", { className: "pl-shop__by", lang: "fr", textContent: ` ${p.author} · ${["", "facile", "plus difficile", "très difficile"][p.level] ?? ""}` })));
    }));

    this.read = bouton("Lire à voix haute", "Read aloud", () => void this.record());
    this.read.hidden = stage === null;
    const consent = el("p", { className: "pl-sheet__text", id: "pl-recital-consent", hidden: stage === null,
      textContent: `Reading aloud records you, for a minute at most. The recording goes to a cloud service that listens to it for the crowd, and ${keepsRecordings() ? "is kept for a while, to help us hear you better (Settings)" : "isn't kept"}. Or type instead: nothing is recorded.` });
    this.read.setAttribute("aria-describedby", "pl-recital-consent");

    this.typed = el("textarea", { id: "pl-recital-typed", className: "pl-talk__input", rows: 4, maxLength: 1000, lang: "fr", spellcheck: false });
    const form = el("form", { className: "pl-shop__form" }, el("label", { htmlFor: "pl-recital-typed", lang: "fr", title: "Or type it", textContent: "Ou écris-le" }), this.typed, el("button", { type: "submit", className: "pl-button pl-button--quiet", lang: "fr", title: "Perform it", textContent: "Présenter" }));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (this.typed.value.trim()) void this.send({ text: this.typed.value });
      else this.status.textContent = shopTrouble("empty");
    });

    dialog.append(choices, this.text, consent, el("div", { className: "pl-shop__buttons" }, this.read), form, this.status, bouton("Quitter la scène", "Leave the stage", () => dialog.close(), true));
    dialog.addEventListener("close", () => {
      this.stage?.cancel();
      this.listening(false);
    });
    this.choose(this.passage);
  }

  open(): void {
    this.status.textContent = "";
    if (!this.dialog.open) this.dialog.showModal();
  }

  private choose(passage: Passage): void {
    this.passage = passage;
    this.typed.value = "";
    this.status.textContent = "";
    this.text.replaceChildren(el("p", { className: "pl-shop__french pl-shop__verse", lang: "fr", textContent: passage.text }), inEnglish(passage.english), el("p", { className: "pl-sheet__text", textContent: passage.tone }));
  }

  private async record(): Promise<void> {
    if (!this.stage || this.busy) return;
    try {
      if (!this.stage.recording) {
        this.status.textContent = "Wait… the microphone is opening.";
        await this.stage.start(() => void this.record());
        this.listening(true);
        this.status.textContent = "The crowd is listening… Press « J'ai fini » (I've finished) at the end.";
        return;
      }
      this.listening(false);
      await this.send({ audio: await this.stage.stop() });
    } catch (error) {
      this.listening(false);
      this.trouble(error);
    }
  }

  private async send(take: { audio: Blob } | { text: string }): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.status.textContent = "The crowd whispers…";
    try {
      const result = await this.perform(this.passage, take);
      const said = result.comment ? [el("span", { className: "pl-shop__shout", lang: "fr", textContent: `« ${result.comment} »` }), ` (${result.commentEnglish ?? ""}) `] : [];
      this.status.replaceChildren(...said, recitedWords(result));
      this.onDone(result);
    } catch (error) {
      this.trouble(error);
    } finally {
      this.busy = false;
    }
  }

  private listening(on: boolean): void {
    this.read.textContent = on ? "J'ai fini" : "Lire à voix haute";
    this.read.title = on ? "I've finished" : "Read aloud";
    this.read.classList.toggle("pl-shop__recording", on);
  }

  private trouble(error: unknown): void {
    this.status.textContent = shopTrouble(error instanceof Error ? error.message : "");
  }
}
