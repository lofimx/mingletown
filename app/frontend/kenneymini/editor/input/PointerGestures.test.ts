// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { PointerGestures, type GestureHandler } from "./PointerGestures";

function pointer(type: string, id: number, x: number, y: number, extra: Partial<{ button: number; pointerType: string; shiftKey: boolean }> = {}): Event {
  const event = new MouseEvent(type, { clientX: x, clientY: y, button: extra.button ?? 0, shiftKey: extra.shiftKey ?? false, bubbles: true });
  Object.defineProperty(event, "pointerId", { value: id });
  Object.defineProperty(event, "pointerType", { value: extra.pointerType ?? "touch" });
  return event;
}

describe("PointerGestures", () => {
  let el: HTMLElement;
  let calls: string[];
  let paints: boolean;
  let pans: boolean;

  beforeEach(() => {
    el = document.createElement("div");
    calls = [];
    paints = false;
    pans = false;
    const log = (name: string) => (...args: (number | boolean)[]) => calls.push([name, ...args.map((a) => Math.round(Number(a) * 100) / 100)].join(" "));
    const handler: GestureHandler = {
      paints: (shift: boolean) => paints && !shift,
      pans: () => pans,
      tap: log("tap"),
      strokeStart: log("strokeStart"),
      strokeMove: log("strokeMove"),
      strokeEnd: log("strokeEnd"),
      strokeCancel: log("strokeCancel"),
      pan: log("pan"),
      pinch: log("pinch"),
      zoom: log("zoom"),
      hover: log("hover"),
      leave: log("leave"),
    };
    new PointerGestures(el, handler);
  });

  it("a press and release in place is a tap", () => {
    el.dispatchEvent(pointer("pointerdown", 1, 10, 10));
    el.dispatchEvent(pointer("pointermove", 1, 13, 12));
    el.dispatchEvent(pointer("pointerup", 1, 13, 12));
    expect(calls).toEqual(["tap 13 12 0"]);
  });

  it("Shift makes a painting tool tap instead of stroke (for flood fill), and the tap knows Shift was held", () => {
    paints = true;
    el.dispatchEvent(pointer("pointerdown", 1, 10, 10, { shiftKey: true }));
    el.dispatchEvent(pointer("pointerup", 1, 10, 10, { shiftKey: true }));
    expect(calls).toEqual(["tap 10 10 1"]);
  });

  it("dragging with a tool that doesn't paint pans instead of tapping", () => {
    el.dispatchEvent(pointer("pointerdown", 1, 10, 10));
    el.dispatchEvent(pointer("pointermove", 1, 40, 10));
    el.dispatchEvent(pointer("pointermove", 1, 50, 20));
    el.dispatchEvent(pointer("pointerup", 1, 50, 20));
    expect(calls).toEqual(["pan 10 10 40 10", "pan 40 10 50 20"]);
  });

  it("dragging with a painting tool is a stroke", () => {
    paints = true;
    el.dispatchEvent(pointer("pointerdown", 1, 10, 10));
    el.dispatchEvent(pointer("pointermove", 1, 30, 10));
    el.dispatchEvent(pointer("pointerup", 1, 30, 10));
    expect(calls).toEqual(["strokeStart 10 10", "strokeMove 30 10", "strokeEnd"]);
  });

  it("the Pan tool and the right mouse button pan", () => {
    pans = true;
    el.dispatchEvent(pointer("pointerdown", 1, 0, 0));
    el.dispatchEvent(pointer("pointermove", 1, 5, 0));
    el.dispatchEvent(pointer("pointerup", 1, 5, 0));
    pans = false;
    paints = true;
    el.dispatchEvent(pointer("pointerdown", 2, 0, 0, { button: 2, pointerType: "mouse" }));
    el.dispatchEvent(pointer("pointermove", 2, 0, 5, { pointerType: "mouse" }));
    el.dispatchEvent(pointer("pointerup", 2, 0, 5, { pointerType: "mouse" }));
    expect(calls).toEqual(["pan 0 0 5 0", "pan 0 0 0 5"]);
  });

  it("a second finger cancels the stroke and pans and pinches", () => {
    paints = true;
    el.dispatchEvent(pointer("pointerdown", 1, 0, 0));
    el.dispatchEvent(pointer("pointerdown", 2, 100, 0));
    el.dispatchEvent(pointer("pointermove", 2, 200, 0));
    el.dispatchEvent(pointer("pointerup", 2, 200, 0));
    el.dispatchEvent(pointer("pointermove", 1, 50, 0)); // the last finger lifting doesn't paint or tap
    el.dispatchEvent(pointer("pointerup", 1, 50, 0));
    expect(calls).toEqual(["strokeStart 0 0", "strokeCancel", "pan 50 0 100 0", "pinch 2"]);
  });

  it("mouse movement without a button hovers; the wheel zooms", () => {
    el.dispatchEvent(pointer("pointermove", 1, 7, 8, { pointerType: "mouse" }));
    el.dispatchEvent(new WheelEvent("wheel", { deltaY: -1 }));
    expect(calls).toEqual(["hover 7 8", "zoom 1"]);
  });
});
