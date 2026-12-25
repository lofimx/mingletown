import { meditateChoices, type Journey, type MeditateChoice, type Travel } from "../core/Meditation";

const STAY: MeditateChoice = { kind: "stay" };

/**
 * Sitting to meditate (plans/2026-12-24-pali-first-pass.md, phase 6): a
 * native modal dialog with what you can do once seated: keep sitting (also
 * Escape, which leaves you seated), get up, and at a place that opens onto
 * another time, open your eyes there. A modern meditation hall opens onto
 * other countries: "Travel to:", a row of flags. Focus starts on "Keep
 * sitting" and goes back to the world when it closes.
 */
export class MeditateDialog {
  readonly dialog: HTMLDialogElement;
  private readonly heading: HTMLHeadingElement;
  private readonly choices: HTMLDivElement;
  private readonly journeys: HTMLDivElement;
  private chosen: MeditateChoice = STAY;
  /** The choice made as it closes (to stay, for Escape). */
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
    this.journeys = document.createElement("div");
    this.journeys.className = "pl-journeys";
    this.journeys.setAttribute("role", "group");
    this.journeys.setAttribute("aria-labelledby", "pl-journeys-title");
    this.dialog.append(this.heading, breath, this.choices, this.journeys);
    this.dialog.addEventListener("close", () => this.onChoose(this.chosen));
    host.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  /** Seated at +place+ ("the meditation cell"), which may open onto +travel+. */
  open(place: string, travel: readonly Travel[]): void {
    this.heading.textContent = `Meditating at ${place}`;
    this.chosen = STAY;
    const { choices, journeys } = meditateChoices(travel);
    this.choices.replaceChildren(...choices.map(({ choice, label }) => {
      const button = this.button(choice);
      button.className = choice.kind === "travel" ? "pl-button" : "pl-button pl-button--quiet";
      button.textContent = label;
      return button;
    }));
    this.journeys.hidden = journeys.length === 0;
    if (journeys.length > 0) {
      const title = document.createElement("p");
      title.id = "pl-journeys-title";
      title.className = "pl-journeys__title";
      title.textContent = "Travel to:";
      this.journeys.replaceChildren(title, ...journeys.map((j) => this.flag(j)));
    }
    this.dialog.showModal();
    this.choices.querySelector<HTMLButtonElement>("button")?.focus();
  }

  private flag({ to, flag, name, fullName }: Journey): HTMLButtonElement {
    const button = this.button({ kind: "travel", to });
    button.className = "pl-journey";
    button.dataset.journey = flag;
    button.setAttribute("aria-label", fullName);
    button.title = fullName;
    button.innerHTML = `<svg class="pl-flag" aria-hidden="true" focusable="false"><use href="#pl-icon-flag_${flag}"></use></svg>`;
    button.append(Object.assign(document.createElement("span"), { className: "pl-journey__name", textContent: name }));
    return button;
  }

  private button(choice: MeditateChoice): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.choice = choice.kind;
    button.addEventListener("click", () => {
      this.chosen = choice;
      this.dialog.close();
    });
    return button;
  }
}
