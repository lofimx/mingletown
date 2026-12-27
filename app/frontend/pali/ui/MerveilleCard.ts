import { modelOf, pictureOf, type Merveille } from "../core/Merveilles";
import type { Stage, Studio } from "../render/Studio";
import { el, inEnglish } from "./sheet";

/**
 * A merveille, close up: turning in 3D (its picture until then, or where
 * there's no WebGL), its French name to press and hear, what it is, and a
 * sentence about it, with its English folded away.
 */
export class MerveilleCard {
  readonly element = el("div", { className: "pl-merveille" });
  private readonly canvas = el("canvas", { className: "pl-merveille__stage" });
  private readonly still = el("img", { className: "pl-merveille__still", alt: "", width: 128, height: 128 });
  private readonly words = el("div", { className: "pl-merveille__words" });
  private stage: Stage | null;

  constructor(studio: Studio | null, private readonly assetsUrl: string, private readonly hear: ((text: string) => void) | null) {
    this.canvas.setAttribute("role", "img");
    this.stage = studio?.stage(this.canvas) ?? null;
    this.element.append(el("div", { className: "pl-merveille__frame" }, this.still, this.canvas), this.words);
  }

  show(m: Merveille): void {
    this.element.dataset.merveille = m.key;
    this.element.dataset.live = "false";
    this.canvas.setAttribute("aria-label", `${m.name}: ${m.en}`);
    this.still.src = `${this.assetsUrl}/${pictureOf(m)}`;
    const name = el("span", { lang: "fr", textContent: m.name });
    const title = this.hear
      ? el("button", { type: "button", className: "pl-merveille__name", title: "Hear it" }, el("span", { className: "mt-sr-only", lang: "fr", textContent: "Écouter : " }), voice(), name)
      : el("p", { className: "pl-merveille__name" }, name);
    if (this.hear) title.addEventListener("click", () => this.hear?.(`${m.name}. ${m.line}`));
    this.words.replaceChildren(title, el("p", { lang: "fr", className: "pl-merveille__kind", textContent: m.kind }), el("p", { lang: "fr", textContent: m.line }), inEnglish(`${m.name}: ${m.en}. ${m.lineEn} (${m.from})`));
    this.stage?.clear();
    void this.stage?.put(modelOf(m), { spin: true }).then((there) => {
      if (there) this.element.dataset.live = "true";
    });
  }

  /** On show again: drawn again. */
  resume(): void {
    this.stage?.resume();
  }
}

function voice(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "pl-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<use href="#pl-icon-voice"></use>';
  return svg;
}
