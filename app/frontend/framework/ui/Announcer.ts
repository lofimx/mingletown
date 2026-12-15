/**
 * Speaks short status messages to screen readers through one visually hidden,
 * polite live region ("Bob joined Plaza", "You joined the call").
 *
 * Use it for events a sighted user would notice in the scene or HUD but that
 * aren't otherwise text a screen reader would reach. Don't announce every
 * movement or frame-by-frame change: keep it to arrivals, departures and state
 * changes the user cares about.
 */
export class Announcer {
  readonly element: HTMLElement;
  private timer = 0;
  private pending: string[] = [];

  constructor(host: HTMLElement) {
    this.element = document.createElement("div");
    this.element.className = "mt-sr-only";
    this.element.setAttribute("role", "status");
    this.element.setAttribute("aria-live", "polite");
    this.element.setAttribute("aria-atomic", "true");
    this.element.dataset.testid = "announcer";
    host.append(this.element);
  }

  /**
   * Clears, then sets the text on the next tick, so a repeated message is
   * announced again. Messages said within the same tick are spoken together.
   */
  say(text: string): void {
    window.clearTimeout(this.timer);
    this.pending.push(text);
    this.element.textContent = "";
    this.timer = window.setTimeout(() => {
      this.element.textContent = this.pending.join(" ");
      this.pending = [];
    }, 50);
  }
}
