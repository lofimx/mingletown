import { bouton, el, inFrench, sheet } from "../sheet";

export interface Choice {
  readonly key: string;
  /** What it says, and in which language ("" for a name). */
  readonly words: string;
  readonly lang: string;
  readonly english: string;
}

/** Which way? Which castle? A question with a big button for each answer; closing it answers nothing. */
export class ChoiceDialog {
  readonly dialog: HTMLDialogElement;
  private readonly list = el("div", { className: "pl-castle__choices" });

  constructor(host: HTMLElement, id: string, french: string, english: string) {
    const { dialog, heading } = sheet(host, id, french);
    inFrench(heading, english);
    this.dialog = dialog;
    dialog.append(this.list, bouton("Rester ici", "Stay here", () => dialog.close(), true));
  }

  ask(choices: readonly Choice[], chosen: (key: string) => void): void {
    this.list.replaceChildren(...choices.map(({ key, words, lang, english }) => {
      const button = el("button", { type: "button", className: "pl-button", textContent: words, lang, title: english });
      button.dataset.choice = key;
      button.addEventListener("click", () => {
        this.dialog.close();
        chosen(key);
      });
      return button;
    }));
    if (!this.dialog.open) this.dialog.showModal();
    this.list.querySelector("button")?.focus();
  }
}
