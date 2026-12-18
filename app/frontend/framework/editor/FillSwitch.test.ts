// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { FillSwitch } from "./FillSwitch";

describe("FillSwitch", () => {
  let fill: FillSwitch;
  let changes: boolean[];
  const button = () => document.querySelector<HTMLButtonElement>("[data-fill-switch]")!;
  const state = () => [button().getAttribute("aria-checked"), button().querySelector("[data-fill-state]")!.textContent];
  const key = (type: "keydown" | "keyup", target: EventTarget = document.body) =>
    target.dispatchEvent(new KeyboardEvent(type, { key: "Shift", bubbles: true }));

  beforeEach(() => {
    document.body.innerHTML = `<button role="switch" aria-checked="false" data-fill-switch>Fill <span data-fill-state>Off</span></button><input>`;
    fill = new FillSwitch(button());
    changes = [];
    fill.onChange = (on) => changes.push(on);
  });

  it("taps turn it on and off (for touch screens)", () => {
    button().click();
    expect([fill.on, ...state()]).toEqual([true, "true", "On"]);
    button().click();
    expect([fill.on, ...state()]).toEqual([false, "false", "Off"]);
    expect(changes).toEqual([true, false]);
  });

  it("is on while Shift is held, then goes back", () => {
    key("keydown");
    expect([fill.on, ...state()]).toEqual([true, "true", "On (Shift)"]);
    key("keyup");
    expect([fill.on, ...state()]).toEqual([false, "false", "Off"]);

    button().click(); // switched on, Shift doesn't turn it off
    key("keydown");
    key("keyup");
    expect(fill.on).toBe(true);
  });

  it("ignores Shift while typing, and forgets a held Shift when the window loses focus", () => {
    key("keydown", document.querySelector("input")!);
    expect(fill.on).toBe(false);
    key("keydown");
    window.dispatchEvent(new Event("blur"));
    expect(fill.on).toBe(false);
  });
});
