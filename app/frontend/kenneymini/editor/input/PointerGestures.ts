/**
 * Turns mouse, pen and touch pointer events on the editor canvas into editor
 * gestures:
 *
 * - **tap** (press and release without moving): apply the tool to that cell
 *   (with Shift held, the Floor tool flood fills instead).
 * - **stroke** (press and drag, when the tool paints): paint cells as you go.
 * - **pan**: drag with the Pan tool, the right or middle mouse button, two
 *   fingers, or one finger with a tool that doesn't paint.
 * - **pinch**: two fingers apart or together; the wheel zooms too.
 *
 * Every drag has a tap or keyboard alternative (WCAG 2.5.7).
 */
export interface GestureHandler {
  /** True when a one-pointer drag should paint (Floor and Erase tools; not with Shift, which fills on tap). */
  paints(shift: boolean): boolean;
  /** True when a one-pointer drag should pan (the Pan tool). */
  pans(): boolean;
  tap(clientX: number, clientY: number, shift: boolean): void;
  strokeStart(clientX: number, clientY: number): void;
  strokeMove(clientX: number, clientY: number): void;
  strokeEnd(): void;
  strokeCancel(): void;
  pan(fromX: number, fromY: number, toX: number, toY: number): void;
  pinch(factor: number): void;
  zoom(steps: number): void;
  hover(clientX: number, clientY: number): void;
  leave(): void;
}

type Mode = "idle" | "tap" | "stroke" | "pan" | "gesture";
interface Point {
  x: number;
  y: number;
}

const TAP_SLOP = 8; // px a tap may wander before it becomes a drag

export class PointerGestures {
  private readonly pointers = new Map<number, Point>();
  private mode: Mode = "idle";
  private start: Point = { x: 0, y: 0 };
  private shift = false;

  constructor(private readonly element: HTMLElement, private readonly handler: GestureHandler) {
    element.style.touchAction = "none";
    element.addEventListener("pointerdown", (e) => this.down(e));
    element.addEventListener("pointermove", (e) => this.move(e));
    element.addEventListener("pointerup", (e) => this.up(e, false));
    element.addEventListener("pointercancel", (e) => this.up(e, true));
    element.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse" && !this.pointers.size) handler.leave();
    });
    element.addEventListener("contextmenu", (e) => e.preventDefault());
    element.addEventListener("wheel", (e) => {
      e.preventDefault();
      handler.zoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  private down(e: PointerEvent): void {
    this.element.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      if (this.mode === "stroke") this.handler.strokeCancel();
      this.mode = "gesture";
      return;
    }
    if (this.pointers.size > 2) return;

    this.start = { x: e.clientX, y: e.clientY };
    this.shift = e.shiftKey;
    if (e.button === 1 || e.button === 2 || this.handler.pans()) this.mode = "pan";
    else if (this.handler.paints(e.shiftKey)) {
      this.mode = "stroke";
      this.handler.strokeStart(e.clientX, e.clientY);
    } else this.mode = "tap";
  }

  private move(e: PointerEvent): void {
    const previous = this.pointers.get(e.pointerId);
    if (!previous) {
      if (e.pointerType === "mouse") this.handler.hover(e.clientX, e.clientY);
      return;
    }
    const before = this.mode === "gesture" ? this.pair() : null;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    switch (this.mode) {
      case "stroke":
        this.handler.strokeMove(e.clientX, e.clientY);
        if (e.pointerType === "mouse") this.handler.hover(e.clientX, e.clientY);
        break;
      case "tap":
        if (Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) > TAP_SLOP) {
          this.mode = "pan"; // a drag with a tool that doesn't paint moves the view
          this.handler.pan(this.start.x, this.start.y, e.clientX, e.clientY);
        }
        break;
      case "pan":
        this.handler.pan(previous.x, previous.y, e.clientX, e.clientY);
        break;
      case "gesture": {
        const after = this.pair();
        if (before && after) {
          this.handler.pan(before.mid.x, before.mid.y, after.mid.x, after.mid.y);
          if (before.distance > 0) this.handler.pinch(after.distance / before.distance);
        }
        break;
      }
    }
  }

  private up(e: PointerEvent, cancelled: boolean): void {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.mode === "gesture") {
      if (!this.pointers.size) this.mode = "idle"; // ignore the last finger lifting
      return;
    }
    if (this.mode === "stroke") {
      if (cancelled) this.handler.strokeCancel();
      else this.handler.strokeEnd();
    } else if (this.mode === "tap" && !cancelled) this.handler.tap(e.clientX, e.clientY, this.shift);
    this.mode = "idle";
  }

  private pair(): { mid: Point; distance: number } | null {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b) return null;
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
}
