import { meditateChoices, type MeditateChoice, type Travel } from "../core/Meditation";

/**
 * Sitting to meditate (plans/2026-12-24-pali-first-pass.md, phase 6): a
 * native modal dialog with what you can do once seated: keep sitting (also
 * Escape, which leaves you seated), get up, and at a place that opens onto
 * another time, open your eyes there. Focus starts on "Keep sitting" and
 * goes back to the world when it closes.
 */
export class MeditateDialog {
  readonly dialog: HTMLDialogElement;
  private readonly heading: HTMLHeadingElement;
  private readonly choices: HTMLDivElement;
  private chosen: MeditateChoice = "stay";
  /** The choice made as it closes ("stay" for Escape). */
  onChoose: (choice: MeditateChoice) => void = () => {};

  constructor(host: HTMLElement) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = "pl-sheet pl-meditate";
    this.dialog.dataset.testid = "meditate";
    this.dialog.setAttribute("aria-labelledby", "pl-meditate-title");
    this.heading = document.createElement("h2");
    this.heading.id = "pl-meditate-title";
    this.heading.className = "pl-sheet__title";
    const breath = document.createElement("p");
    breath.className = "pl-sheet__text";
    breath.textContent = "You close your eyes. Breathing in, breathing out.";
    this.choices = document.createElement("div");
    this.choices.className = "pl-meditate__choices";
    this.dialog.append(this.heading, breath, this.choices);
    this.dialog.addEventListener("close", () => this.onChoose(this.chosen));
    host.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  /** Seated at +place+ ("the meditation cell"), which may open onto +travel+. */
  open(place: string, travel: Travel | null): void {
    this.heading.textContent = `Meditating at ${place}`;
    this.chosen = "stay";
    this.choices.replaceChildren(...meditateChoices(travel).map(({ choice, label }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = choice === "travel" ? "pl-button" : "pl-button pl-button--quiet";
      button.dataset.choice = choice;
      button.textContent = label;
      button.addEventListener("click", () => {
        this.chosen = choice;
        this.dialog.close();
      });
      return button;
    }));
    this.dialog.showModal();
    this.choices.querySelector<HTMLButtonElement>("button")?.focus();
  }
}
