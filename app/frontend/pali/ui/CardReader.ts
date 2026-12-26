import { FRESH, sameCard, tried, triedWords, type Attempt, type Card } from "../core/Reading";
import { langOf, type Writing } from "../core/Writing";

/**
 * A card held up to be read (plans/2026-12-26-4-reading-quests.md), in the
 * picture window's place: its words, large, with a button to hear them;
 * once they're read (aloud or typed, with the conversation's own microphone
 * and box), three pictures to choose from. The server says whether it was
 * read and which picture is right (Pali::Reading).
 */
export class CardReader {
  readonly element = el("section", "pl-card");
  private readonly stars = el("p", "pl-card__progress");
  private readonly text = el("p", "pl-card__text");
  private readonly hearIt = el("button", "pl-icon-button pl-card__hear");
  private readonly choices = el("div", "pl-card__choices");
  private card: Card | null = null;
  private attempt: Attempt = FRESH;

  constructor(private readonly assetsUrl: string, private readonly writing: () => Writing, hear: (card: Card) => void, private readonly choose: (key: string) => void) {
    this.element.dataset.testid = "card";
    this.element.setAttribute("aria-label", "Card to read");
    this.element.hidden = true;
    this.hearIt.type = "button";
    this.hearIt.setAttribute("aria-label", "Hear the card");
    this.hearIt.title = "Hear the card";
    this.hearIt.append(icon("voice"));
    this.hearIt.addEventListener("click", () => this.card && hear(this.card));
    this.choices.setAttribute("role", "group");
    this.choices.setAttribute("aria-label", "Which picture is it?");
    this.element.append(this.stars, this.text, this.hearIt, this.choices);
  }

  /** The card being read, if one is. */
  get reading(): Card | null {
    return this.card;
  }

  /** Whether its words are to be read now (not its picture chosen). */
  get awaitsReading(): boolean {
    return this.card !== null && !this.attempt.choosing;
  }

  /** Holds up +card+ (the same one stays as it is), or puts it away. True if it's another one. */
  show(card: Card | null): boolean {
    if (sameCard(card, this.card)) return false;
    this.card = card;
    this.attempt = FRESH;
    this.element.hidden = card === null;
    if (card) this.draw(card);
    return true;
  }

  /** It was tried: +read+ well enough or not. What to say of it. */
  tried(read: boolean): string {
    this.attempt = tried(this.attempt, read);
    this.choices.hidden = !this.attempt.choosing;
    return triedWords(this.attempt, read);
  }

  focusChoices(): void {
    this.choices.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }

  /** That wasn't its picture: it can't be chosen again. */
  wrong(key: string): void {
    for (const button of this.choices.querySelectorAll("button")) if (button.dataset.key === key) button.disabled = true;
    this.focusChoices();
  }

  private draw(card: Card): void {
    const [done, of] = card.progress;
    this.stars.textContent = `Card ${done + 1} of ${of}`;
    this.text.textContent = card.text;
    this.text.lang = langOf(card.language, this.writing());
    this.element.dataset.length = card.text.length > 22 ? "long" : "short";
    this.choices.hidden = true;
    this.choices.replaceChildren(...card.choices.map(({ key, name, picture }) => {
      const button = el("button", "pl-card__choice");
      button.type = "button";
      button.dataset.key = key;
      button.setAttribute("aria-label", name);
      const img = el("img");
      img.src = `${this.assetsUrl}/${picture}`;
      img.alt = "";
      img.width = img.height = 128;
      button.append(img);
      button.addEventListener("click", () => this.choose(key));
      return button;
    }));
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  return element;
}

function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "pl-icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#pl-icon-${name}`);
  svg.append(use);
  return svg;
}
