import type { LanguageCode } from "../core/Languages";
import type { Picture } from "../core/Pictures";
import { langOf, written, type Writing } from "../core/Writing";
import type { Stage, Studio } from "../render/Studio";

/**
 * The window beside whoever you're talking to
 * (plans/2026-12-26-3-pictures.md): a picture of what's being talked about,
 * turning slowly (a verb is acted out by your own character), and its word
 * beneath, to press and hear. One at a time: a button goes on to the next.
 * It's never announced: its words are already in the log.
 */
export class PictureWindow {
  readonly element = el("div", "pl-picture");
  private readonly canvas = el("canvas", "pl-picture__stage");
  private readonly still = el("img", "pl-picture__still");
  private readonly word = el("button", "pl-picture__word");
  private readonly next = el("button", "pl-icon-button pl-picture__next");
  private stage: Stage | null = null;
  private actor: string | null = null;
  private pictures: readonly Picture[] = [];
  private at = 0;
  private code: LanguageCode = "fr";

  constructor(private readonly assetsUrl: string, private readonly writing: () => Writing, private readonly hear: (word: string, code: LanguageCode) => void) {
    this.element.dataset.testid = "picture";
    this.canvas.setAttribute("role", "img");
    this.still.alt = "";
    this.still.width = this.still.height = 128;
    this.word.type = this.next.type = "button";
    this.word.title = "Hear it";
    this.word.addEventListener("click", () => this.shown && this.hear(this.shown.word, this.code));
    this.next.setAttribute("aria-label", "Next picture");
    this.next.title = "Next picture";
    this.next.append(icon("next"));
    this.next.addEventListener("click", () => this.turnTo((this.at + 1) % this.pictures.length));
    const frame = el("div", "pl-picture__frame");
    frame.append(this.still, this.canvas);
    this.element.append(frame, this.word, this.next);
    this.element.hidden = true;
  }

  /** From now on pictures are live; +actor+ (a model: your character) acts out verbs. */
  live(studio: Studio, actor: string): void {
    this.stage = studio.stage(this.canvas);
    this.actor = actor;
  }

  /** Shows the first of +pictures+; with none, whatever's there stays. */
  show(pictures: readonly Picture[], code: LanguageCode): void {
    const able = pictures.filter((p) => p.still !== null || this.stage !== null);
    if (able.length === 0) return;
    this.pictures = able;
    this.code = code;
    this.next.hidden = able.length < 2;
    this.element.hidden = false;
    this.turnTo(0);
  }

  hide(): void {
    this.pictures = [];
    this.element.hidden = true;
    this.stage?.clear();
  }

  /** The script changed. */
  redraw(): void {
    if (this.shown) this.drawWord(this.shown);
  }

  private get shown(): Picture | undefined {
    return this.pictures[this.at];
  }

  private turnTo(at: number): void {
    this.at = at;
    const picture = this.shown!;
    this.element.dataset.picture = picture.model ?? picture.clip;
    this.element.dataset.live = "false";
    this.canvas.setAttribute("aria-label", picture.kind === "person" ? picture.name : `Picture: ${picture.name}`);
    this.still.hidden = picture.still === null;
    if (picture.still) this.still.src = `${this.assetsUrl}/${picture.still}`;
    this.drawWord(picture);
    const acted = picture.kind === "verb", model = acted ? this.actor : picture.model;
    if (!this.stage || !model) return;
    this.stage.clear();
    void this.stage.put(model, { spin: !acted && picture.kind !== "person", clip: picture.clip, hold: picture.hold, prop: picture.prop }).then((there) => {
      if (there) this.element.dataset.live = "true";
    });
  }

  private drawWord(picture: Picture): void {
    const label = el("span");
    label.textContent = written({ text: picture.word }, this.code, this.writing()).text;
    label.lang = langOf(this.code, this.writing());
    const hear = el("span", "mt-sr-only");
    hear.textContent = "Hear: ";
    this.word.replaceChildren(hear, icon("voice"), label);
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
