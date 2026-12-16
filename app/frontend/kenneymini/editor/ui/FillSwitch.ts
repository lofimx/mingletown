/**
 * The Models panel's "Fill" switch: while it's on, the Floor tool flood fills
 * the connected area of the same floor instead of painting one cell. Tapping
 * it latches it (touch screens have no Shift key). Holding Shift turns it on
 * until you let go, which is what makes Shift+click and Shift+Enter fill.
 */
export class FillSwitch {
  onChange: (on: boolean) => void = () => {};
  private latched = false;
  private shiftHeld = false;

  constructor(private readonly button: HTMLButtonElement) {
    button.addEventListener("click", () => {
      this.latched = !this.latched;
      this.update();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Shift" && !isTyping(e.target)) this.setShift(true);
    });
    document.addEventListener("keyup", (e) => {
      if (e.key === "Shift") this.setShift(false);
    });
    window.addEventListener("blur", () => this.setShift(false));
    this.update(false);
  }

  get on(): boolean {
    return this.latched || this.shiftHeld;
  }

  private setShift(held: boolean): void {
    if (held === this.shiftHeld) return;
    this.shiftHeld = held;
    this.update();
  }

  private update(notify = true): void {
    this.button.setAttribute("aria-checked", String(this.on));
    const state = this.button.querySelector("[data-fill-state]");
    if (state) state.textContent = this.latched ? "On" : this.shiftHeld ? "On (Shift)" : "Off";
    if (notify) this.onChange(this.on);
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}
