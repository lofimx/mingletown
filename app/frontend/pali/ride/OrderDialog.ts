import { tooltip } from "../../framework/ui/Tooltip";
import { hearingTrouble } from "../speech/core/Speaking";
import type { Ears } from "../speech/Ears";
import { button, el, inFrench, sheet, statusLine } from "../ui/sheet";

/** A sentence of the train's: French, with its English. */
export interface Line {
  readonly fr: string;
  readonly en: string;
}

export interface Dish {
  readonly key: string;
  readonly name: string;
  readonly word: string;
  readonly picture: string;
}

/** What the kitchen answers: what it says, and the dish that's now in your bag, if any. */
export interface Served {
  readonly say: Line;
  readonly dish: Dish | null;
}

/**
 * Ordering on the train (plans/2026-12-26-7-train-food.md): it asks what
 * you'd like, in French, with pictures to press; or type or say anything,
 * in French or English. What it brings is in your bag.
 */
export class OrderDialog {
  readonly dialog: HTMLDialogElement;
  private readonly heading: HTMLHeadingElement;
  private readonly choices = el("div", { className: "pl-order__choices" });
  private readonly list = el("ul", { className: "pl-spells__list pl-order__menu" });
  private readonly input = el("input", { type: "text", id: "pl-order-text", maxLength: 100, autocomplete: "off", className: "pl-order__text" });
  private readonly mic = el("button", { type: "button", className: "pl-icon-button" });
  private readonly status = statusLine();
  private readonly served = el("div", { className: "pl-order__served", hidden: true });
  private readonly thanks = button("Merci !", () => this.dialog.close());
  private busy = false;

  constructor(host: HTMLElement, private readonly assetsUrl: string, private readonly ears: Ears | null,
    private readonly order: (what: { dish: string } | { text: string }) => Promise<Served | null>, private readonly speak: (text: string) => void) {
    ({ dialog: this.dialog, heading: this.heading } = sheet(host, "order", ""));
    this.heading.lang = this.thanks.lang = "fr";
    this.thanks.title = "Thank you!";
    const send = el("button", { type: "submit", className: "pl-icon-button" }, icon("send"));
    send.lang = "fr";
    send.setAttribute("aria-label", "Commander");
    send.setAttribute("aria-description", "Order it");
    tooltip(send, "Commander");
    const form = el("form", { className: "pl-order__form" }, el("label", { htmlFor: this.input.id, lang: "fr", title: "Or anything else, in French or English", textContent: "Ou autre chose, en français ou en anglais :" }), el("div", { className: "pl-order__row" }, this.input, ...(ears ? [this.mic] : []), send));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      if (text) void this.ask({ text });
    });
    this.mic.addEventListener("click", () => void this.listen());
    this.renderMic(false);
    const close = el("button", { type: "button", className: "pl-icon-button pl-order__close" }, icon("close"));
    inFrench(close, "Close").setAttribute("aria-label", "Fermer");
    close.addEventListener("click", () => this.dialog.close());
    this.dialog.prepend(el("header", { className: "pl-sheet__header" }, this.heading, close));
    this.choices.append(this.list, form);
    this.dialog.append(this.choices, this.served, this.status, this.thanks);
    this.dialog.addEventListener("close", () => {
      this.ears?.cancel();
      this.renderMic(false);
    });
  }

  open(question: Line, menu: readonly Dish[]): void {
    this.heading.textContent = question.fr;
    this.heading.title = question.en;
    this.list.setAttribute("aria-label", question.en);
    this.list.replaceChildren(...menu.map((dish) => {
      const choose = el("button", { type: "button", className: "pl-spells__spell", title: dish.name }, this.picture(dish, 72), el("span", { lang: "fr", textContent: dish.word }), el("span", { className: "mt-sr-only", textContent: ` (${dish.name})` }));
      choose.dataset.dish = dish.key;
      choose.addEventListener("click", () => void this.ask({ dish: dish.key }));
      return el("li", {}, choose);
    }));
    this.input.value = "";
    this.status.replaceChildren();
    this.choices.hidden = false;
    this.served.hidden = this.thanks.hidden = true;
    this.dialog.showModal();
    this.speak(question.fr);
  }

  private async ask(what: { dish: string } | { text: string }): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.status.textContent = "…";
    const answer = await this.order(what).finally(() => (this.busy = false));
    if (!answer) return void (this.status.textContent = "The kitchen didn't hear that. Try again.");
    this.status.replaceChildren(el("span", { lang: "fr", className: "pl-order__said", textContent: answer.say.fr }), " ", el("span", { className: "pl-order__english", textContent: answer.say.en }));
    if (this.dialog.open) this.speak(answer.say.fr);
    if (!answer.dish) return this.input.select();
    this.served.replaceChildren(this.picture(answer.dish, 160));
    this.choices.hidden = true;
    this.served.hidden = this.thanks.hidden = false;
    this.thanks.focus();
  }

  private picture(dish: Dish, size: number): HTMLImageElement {
    return el("img", { src: `${this.assetsUrl}/${dish.picture}`, alt: "", width: size, height: size });
  }

  /** Push-to-talk, in French: pressed again, or once you're quiet, what was heard is ordered. */
  private async listen(): Promise<void> {
    if (!this.ears || this.busy) return;
    try {
      if (!this.ears.listening) {
        this.status.textContent = "Wait… the microphone is opening.";
        await this.ears.start((why) => {
          if (why === "finished") return void this.listen();
          this.ears?.cancel();
          this.renderMic(false);
          this.status.textContent = hearingTrouble(why);
        });
        this.renderMic(true);
        this.status.textContent = "Listening… It stops by itself when you do.";
        return;
      }
      this.renderMic(false);
      this.status.textContent = "Listening to what you said…";
      const { canonical } = await this.ears.hear("fr", "");
      if (!this.dialog.open) return;
      this.input.value = canonical;
      await this.ask({ text: canonical });
    } catch (error) {
      this.status.textContent = hearingTrouble(error instanceof Error ? error.message : "");
    }
  }

  private renderMic(listening: boolean): void {
    this.mic.setAttribute("aria-pressed", String(listening));
    this.mic.setAttribute("aria-label", listening ? "Terminer" : "Parler");
    inFrench(this.mic, listening ? "Stop, and have it heard" : "Say it, in French");
    this.mic.replaceChildren(icon(listening ? "stop" : "mic"));
  }
}

export function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "pl-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<use href="#pl-icon-${name}"></use>`;
  return svg;
}
