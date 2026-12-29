import { COLOURS, PIECES, SPARKLES } from "../../core/Outfits";
import type { PanelEars } from "../ConversationPanel";
import { bouton, el, inFrench, sheet, statusLine } from "../sheet";
import { speakButton } from "./speakButton";

/**
 * The boot room's sewing table: say (or type) what you'd like to wear, in
 * French, and it's made. The words it knows are there to press, too, and
 * make the sentence for you.
 */
export class SewingDialog {
  readonly dialog: HTMLDialogElement;
  private readonly input = el("input", { id: "pl-sewing-input", className: "pl-talk__input", lang: "fr", autocomplete: "off", spellcheck: false, maxLength: 200 });
  private readonly status = statusLine();
  private readonly chosen: { piece?: string; colour?: string; sparkle?: string } = {};
  onDescribed: (text: string) => void = () => {};

  constructor(host: HTMLElement, ears: PanelEars | null) {
    const { dialog, heading } = sheet(host, "sewing", "La table à coudre");
    inFrench(heading, "The sewing table");
    this.dialog = dialog;
    const speak = speakButton(ears, "Parler", "Say it", (text) => {
      this.input.value = text;
      this.make();
    }, (words) => { this.status.textContent = words; }, () => ({ source: "sewing" }));
    const form = el("form", { className: "pl-talk__form" }, inFrench(el("label", { htmlFor: this.input.id, className: "pl-talk__label", textContent: "Je voudrais…" }), "I'd like…"), this.input);
    if (speak) form.append(speak.button);
    form.append(inFrench(el("button", { type: "submit", className: "pl-button", textContent: "Coudre" }), "Sew it"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.make();
    });
    dialog.append(el("p", { className: "pl-sheet__text", textContent: "What would you like to wear? Say it in French, or press the words." }),
      this.words("Quoi ?", "What?", "piece", Object.entries(PIECES).map(([key, { says, english }]) => ({ key, says, english }))),
      this.words("De quelle couleur ?", "What colour?", "colour", Object.entries(COLOURS).map(([key, { hex, english }]) => ({ key, says: key === "or" ? "doré" : key, english, hex }))),
      this.words("Et puis ?", "And then?", "sparkle", Object.entries(SPARKLES).map(([key, { says, english }]) => ({ key, says, english }))),
      form, this.status,
      el("div", { className: "pl-shop__buttons" }, bouton("Tout enlever", "Take it all off", () => this.onDescribed("rien"), true), bouton("Fermer", "Close", () => dialog.close(), true)));
    dialog.addEventListener("close", () => speak?.cancel());
  }

  open(): void {
    this.input.value = "";
    this.status.textContent = "";
    for (const key of ["piece", "colour", "sparkle"] as const) delete this.chosen[key];
    this.press();
    if (!this.dialog.open) this.dialog.showModal();
  }

  /** It didn't name anything we can make. */
  puzzled(): void {
    this.status.textContent = "Hm… it can make a hat, a crown of flowers, a tiara, a cape or wings. Which would you like?";
  }

  private make(): void {
    if (this.input.value.trim()) this.onDescribed(this.input.value);
    else this.puzzled();
  }

  private words(french: string, english: string, kind: "piece" | "colour" | "sparkle", words: readonly { key: string; says: string; english: string; hex?: string }[]): HTMLElement {
    const group = el("fieldset", { className: "pl-castle__words" }, inFrench(el("legend", { textContent: french }), english));
    for (const { key, says, english: meaning, hex } of words) {
      const button = el("button", { type: "button", className: "pl-castle__word", textContent: says });
      inFrench(button, meaning).setAttribute("aria-description", meaning);
      button.dataset[kind] = key;
      button.dataset.says = says;
      if (hex) button.style.setProperty("--swatch", hex);
      button.addEventListener("click", () => {
        this.chosen[kind] = this.chosen[kind] === says ? undefined : says;
        this.press();
        this.input.value = [this.chosen.piece ?? "", this.chosen.colour ?? "", this.chosen.sparkle ?? ""].filter(Boolean).join(" ");
      });
      group.append(button);
    }
    return group;
  }

  private press(): void {
    const all = Object.values(this.chosen);
    for (const button of this.dialog.querySelectorAll<HTMLElement>("[data-says]")) button.setAttribute("aria-pressed", String(all.includes(button.dataset.says ?? "")));
  }
}
