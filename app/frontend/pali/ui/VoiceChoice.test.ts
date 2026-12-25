// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { VoiceChoice } from "./VoiceChoice";

const radio = (value: string) => document.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `<fieldset data-voice-choice><input type="radio" name="v" value="" checked><input type="radio" name="v" value="kitten-mini"></fieldset>`;
});

it("keeps the engine chosen, and shows it next time", () => {
  VoiceChoice.mount();
  expect(VoiceChoice.current()).toBeNull();
  radio("kitten-mini").click();
  expect(VoiceChoice.current()).toBe("kitten-mini");
  radio("").checked = true;
  VoiceChoice.mount();
  expect(radio("kitten-mini").checked).toBe(true);
  radio("").click();
  expect(VoiceChoice.current()).toBeNull();
});

it("shows the defaults when the engine chosen is no longer offered", () => {
  localStorage.setItem("pali.voice.engine", "gone");
  VoiceChoice.mount();
  expect(radio("").checked).toBe(true);
});
