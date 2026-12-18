// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterPicker } from "./CharacterPicker";

function picker(checked: string | null) {
  document.body.innerHTML = `
    <form data-character-picker>
      ${["character-knight", "character-robot"].map((id) => `
        <label><input type="radio" name="character" value="${id}" ${id === checked ? "checked" : ""}><span>${id}</span></label>`).join("")}
      <input type="submit" value="Enter Kenney Mini">
    </form>`;
  const form = document.querySelector("form")!;
  const submit = vi.fn();
  form.requestSubmit = submit;
  CharacterPicker.start(document);
  const card = (id: string) => document.querySelector<HTMLInputElement>(`input[value=${id}]`)!.closest("label")!;
  return { submit, card };
}

describe("CharacterPicker", () => {
  beforeEach(() => (document.body.innerHTML = ""));

  it("first pick only selects; picking the same character again joins", () => {
    const { submit, card } = picker(null);
    card("character-knight").click();
    expect(submit).not.toHaveBeenCalled();
    card("character-knight").click();
    expect(submit).toHaveBeenCalledOnce();
  });

  it("switching characters selects without joining", () => {
    const { submit, card } = picker(null);
    card("character-knight").click();
    card("character-robot").click();
    expect(submit).not.toHaveBeenCalled();
    card("character-robot").click();
    expect(submit).toHaveBeenCalledOnce();
  });

  it("a returning player's pre-selected character joins with one pick", () => {
    const { submit, card } = picker("character-robot");
    card("character-robot").click();
    expect(submit).toHaveBeenCalledOnce();
  });

  it("Space on the selected character joins, once, whether or not the browser also clicks", () => {
    const { submit } = picker("character-robot");
    const robot = document.querySelector<HTMLInputElement>("input[value=character-robot]")!;
    robot.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    robot.click(); // Firefox-style activation click; Chrome sends none
    robot.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it("Space on an unselected character only selects it", () => {
    const { submit } = picker("character-robot");
    const knight = document.querySelector<HTMLInputElement>("input[value=character-knight]")!;
    knight.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    knight.click();
    knight.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(submit).not.toHaveBeenCalled();
    expect(knight.checked).toBe(true);
  });

  it("does nothing on pages without the picker", () => {
    document.body.innerHTML = "<form></form>";
    expect(CharacterPicker.start(document)).toBeNull();
  });
});
