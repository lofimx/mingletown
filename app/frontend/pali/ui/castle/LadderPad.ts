import { el, inFrench } from "../sheet";

export type LadderMove = "left" | "right" | "up" | "down";

const ARROWS: readonly (readonly [LadderMove, string, string, string])[] = [
  ["up", "Monter", "Climb up", "M12 20V5M5 11l7-7 7 7"], ["left", "À gauche", "Slide left", "M20 12H5M11 5l-7 7 7 7"],
  ["right", "À droite", "Slide right", "M4 12h15M13 5l7 7-7 7"], ["down", "Descendre", "Climb down, and get off", "M12 4v15M5 13l7 7 7-7"],
];

/** Arrows to press while you're on the ladder (the arrow keys do the same). */
export class LadderPad {
  readonly element = el("div", { className: "pl-ladder", hidden: true });
  onMove: (move: LadderMove) => void = () => {};

  constructor(host: HTMLElement) {
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Échelle");
    this.element.lang = "fr";
    this.element.dataset.testid = "ladder";
    for (const [move, french, english, path] of ARROWS) {
      const button = el("button", { type: "button", className: `pl-ladder__${move}` });
      button.innerHTML = `<svg viewBox="0 0 24 24" class="pl-icon" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="${path}"/></svg>`;
      button.setAttribute("aria-label", french);
      inFrench(button, english).setAttribute("aria-description", english);
      button.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the world
      button.addEventListener("click", () => this.onMove(move));
      this.element.append(button);
    }
    host.append(this.element);
  }
}
