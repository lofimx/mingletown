// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { KeyboardInput } from "./KeyboardInput";

function press(target: EventTarget, code: string, type: "keydown" | "keyup" = "keydown") {
  target.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

describe("KeyboardInput", () => {
  it("walks with arrows and W/A/S/D", () => {
    const input = new KeyboardInput(window);
    input.letters = true;
    press(window, "ArrowUp");
    press(window, "KeyD");
    expect(input.keys).toEqual({ up: true, down: false, left: false, right: true });
    press(window, "ArrowUp", "keyup");
    press(window, "KeyD", "keyup");
  });

  it("ignores W/A/S/D when letter keys are off, but arrows still walk", () => {
    const input = new KeyboardInput(window);
    input.setLetters(false, null);
    press(window, "KeyW");
    expect(input.keys.up).toBe(false);
    press(window, "ArrowUp");
    expect(input.keys.up).toBe(true);
    press(window, "ArrowUp", "keyup");
  });

  it("ignores keys typed into fields, the menu, chat and dialogs", () => {
    const input = new KeyboardInput(window);
    const field = document.createElement("input");
    const menu = document.createElement("nav");
    menu.dataset.capturesKeys = "";
    const item = document.createElement("button");
    menu.append(item);
    document.body.append(field, menu);
    press(field, "ArrowLeft");
    press(item, "ArrowLeft");
    expect(input.keys.left).toBe(false);
  });

  it("remembers the letter-key choice", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(KeyboardInput.lettersPreferred(storage)).toBe(true);
    new KeyboardInput(window).setLetters(false, storage);
    expect(KeyboardInput.lettersPreferred(storage)).toBe(false);
  });
});
