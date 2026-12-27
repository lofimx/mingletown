import { inFrench } from "./sheet";

export type SleepChoice = "sleep" | "rise";

/** In bed: fall asleep (from the dream: wake up), or get up. In French in the dream realm. A native modal; Escape gets you up. */
export class SleepDialog {
  readonly dialog: HTMLDialogElement;
  private chosen: SleepChoice = "rise";
  onChoose: (choice: SleepChoice) => void = () => {};

  constructor(host: HTMLElement, dreaming: boolean) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = "pl-sheet pl-meditate pl-sleep";
    this.dialog.dataset.testid = "sleep";
    this.dialog.setAttribute("aria-labelledby", "pl-sleep-title");
    const title = Object.assign(document.createElement("h2"), { id: "pl-sleep-title", className: "pl-sheet__title", textContent: dreaming ? "Au lit" : "In bed" });
    if (dreaming) inFrench(title, "In bed");
    const text = Object.assign(document.createElement("p"), {
      className: "pl-sheet__text",
      textContent: dreaming ? "The pillow smells of home. If you fall asleep here, you'll wake up in the real world." : "The bed is warm, and your eyes are closing. Who knows where you'll wake up?",
    });
    const choices = Object.assign(document.createElement("div"), { className: "pl-meditate__choices" });
    const sleep = this.button("sleep", dreaming ? "Fermer les yeux, et se réveiller" : "Fall asleep", "pl-button");
    const rise = this.button("rise", dreaming ? "Se lever" : "Get up", "pl-button pl-button--quiet");
    if (dreaming) {
      inFrench(sleep, "Close your eyes, and wake up");
      inFrench(rise, "Get up");
    }
    choices.append(sleep, rise);
    this.dialog.append(title, text, choices);
    this.dialog.addEventListener("close", () => this.onChoose(this.chosen));
    host.append(this.dialog);
  }

  open(): void {
    this.chosen = "rise";
    if (!this.dialog.open) this.dialog.showModal();
  }

  private button(choice: SleepChoice, label: string, className: string): HTMLButtonElement {
    const button = Object.assign(document.createElement("button"), { type: "button", className, textContent: label });
    button.addEventListener("click", () => {
      this.chosen = choice;
      this.dialog.close();
    });
    return button;
  }
}
