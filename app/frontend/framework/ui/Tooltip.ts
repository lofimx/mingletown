/**
 * A small hover/focus tooltip for icon buttons (CSS draws it from
 * `data-tooltip`; see media.css). It's for sighted mouse and keyboard users:
 * screen readers get the button's accessible name instead, so the tooltip text
 * is hidden from assistive tech.
 *
 * WCAG 1.4.13: it stays while hovered (it's part of the button), and Escape
 * dismisses it until the pointer or focus leaves.
 */
export function tooltip(target: HTMLElement, text: string): void {
  target.dataset.tooltip = text;
  if (target.dataset.tooltipBound) return;
  target.dataset.tooltipBound = "true";
  target.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && target.dataset.tooltipDismissed === undefined) {
      target.dataset.tooltipDismissed = "";
      e.stopPropagation(); // the first Escape only closes the tooltip
    }
  });
  const reset = () => delete target.dataset.tooltipDismissed;
  target.addEventListener("pointerleave", reset);
  target.addEventListener("blur", reset);
}
