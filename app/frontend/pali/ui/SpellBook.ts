import { tooltip } from "../../framework/ui/Tooltip";
import type { Item } from "../core/Items";
import type { LanguageCode } from "../core/Languages";
import { hearingTrouble } from "../speech/core/Speaking";
import type { PanelEars } from "./ConversationPanel";
import { inFrench } from "./sheet";

/**
 * Magic (core/Spells): a wand button in the HUD opens the spell book, where
 * a spell is cast by choosing it, typing its word or saying it. Nothing
 * needs the microphone or typing. Shown once you know a spell. The world
 * waits while it's open.
 */
export class SpellBook {
  readonly button: HTMLButtonElement;
  readonly dialog: HTMLDialogElement;
  private readonly list: HTMLUListElement;
  private readonly input: HTMLInputElement;
  private readonly status: HTMLParagraphElement;
  private readonly mic: HTMLButtonElement;
  private hearing = false;
  /** A spell chosen (its item) or said (words). */
  onCast: (cast: { spell: string } | { text: string }) => void = () => {};

  constructor(
    host: HTMLElement, private readonly assetsUrl: string, private readonly language: LanguageCode,
    private readonly wordOf: (item: Item) => string, private readonly ears: PanelEars | null,
  ) {
    this.button = Object.assign(document.createElement("button"), { type: "button", className: "mt-attack-button pl-magic", hidden: true });
    this.button.dataset.testid = "magic";
    this.button.setAttribute("aria-label", "Mots magiques");
    this.button.lang = "fr";
    this.button.setAttribute("aria-description", "Magic words");
    this.button.setAttribute("aria-haspopup", "dialog");
    tooltip(this.button, "Mots magiques");
    this.button.append(wand());
    this.button.addEventListener("click", () => this.open());

    this.dialog = document.createElement("dialog");
    this.dialog.className = "pl-sheet pl-spells";
    this.dialog.dataset.testid = "spells";
    this.dialog.setAttribute("aria-labelledby", "pl-spells-title");
    const title = Object.assign(document.createElement("h2"), { id: "pl-spells-title", className: "pl-sheet__title", lang: "fr", title: "Magic words", textContent: "Mots magiques" });
    this.list = Object.assign(document.createElement("ul"), { className: "pl-spells__list" });
    const form = Object.assign(document.createElement("form"), { className: "pl-talk__form" });
    const label = Object.assign(document.createElement("label"), { className: "pl-talk__label", htmlFor: "pl-spells-input", lang: "fr", title: "Or say one", textContent: "Ou dis-en un" });
    this.input = Object.assign(document.createElement("input"), { id: "pl-spells-input", className: "pl-talk__input", autocomplete: "off", maxLength: 100, spellcheck: false });
    this.mic = Object.assign(document.createElement("button"), { type: "button", className: "pl-icon-button pl-talk__swap", hidden: ears === null });
    this.mic.addEventListener("click", () => void this.listen());
    this.renderMic(false);
    const say = Object.assign(document.createElement("button"), { type: "submit", className: "pl-button pl-talk__say", lang: "fr", title: "Say", textContent: "Dire" });
    form.append(label, this.input, this.mic, say);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (this.input.value.trim()) this.cast({ text: this.input.value });
    });
    this.status = Object.assign(document.createElement("p"), { className: "pl-talk__status" });
    this.status.setAttribute("role", "status");
    const close = Object.assign(document.createElement("button"), { type: "button", className: "pl-button pl-button--quiet", lang: "fr", title: "Close", textContent: "Fermer" });
    close.addEventListener("click", () => this.dialog.close());
    this.dialog.append(title, this.list, form, this.status, close);
    this.dialog.addEventListener("close", () => {
      this.ears?.cancel();
      this.renderMic(false);
    });
    host.append(this.button, this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  setSpells(spells: readonly Item[]): void {
    this.button.hidden = spells.length === 0;
    this.list.replaceChildren(...spells.map((spell) => {
      const li = document.createElement("li");
      const button = Object.assign(document.createElement("button"), { type: "button", className: "pl-spells__spell" });
      button.dataset.spell = spell.key;
      const img = Object.assign(document.createElement("img"), { src: `${this.assetsUrl}/${spell.picture}`, alt: "", width: 56, height: 56 });
      const word = Object.assign(document.createElement("span"), { textContent: `${this.wordOf(spell)} !`, lang: this.language });
      const meaning = Object.assign(document.createElement("span"), { className: "mt-sr-only", textContent: ` (${spell.name})` });
      button.append(img, word, meaning);
      button.title = spell.name;
      button.addEventListener("click", () => this.cast({ spell: spell.key }));
      li.append(button);
      return li;
    }));
  }

  open(): void {
    this.input.value = "";
    this.status.textContent = "";
    if (!this.dialog.open) this.dialog.showModal();
  }

  private cast(cast: { spell: string } | { text: string }): void {
    this.dialog.close();
    this.onCast(cast);
  }

  private async listen(): Promise<void> {
    if (!this.ears || this.hearing) return;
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
      this.hearing = true;
      this.renderMic(false);
      this.status.textContent = "Listening to what you said…";
      const { canonical } = await this.ears.hear(this.language, "");
      if (this.dialog.open) this.cast({ text: canonical });
    } catch (error) {
      this.status.textContent = hearingTrouble(error instanceof Error ? error.message : "");
    } finally {
      this.hearing = false;
    }
  }

  private renderMic(listening: boolean): void {
    this.mic.setAttribute("aria-pressed", String(listening));
    this.mic.setAttribute("aria-label", listening ? "Terminer" : "Parler");
    inFrench(this.mic, listening ? "Stop, and have it heard" : "Speak");
    this.mic.innerHTML = `<svg class="pl-icon" aria-hidden="true" focusable="false"><use href="#pl-icon-${listening ? "stop" : "mic"}"></use></svg>`;
  }
}

function wand(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "mt-icon");
  svg.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L14 10"/><path d="M17 3v4M15 5h4M20 11v3M18.5 12.5h3M10 3v3M8.5 4.5h3"/></g>';
  return svg;
}
