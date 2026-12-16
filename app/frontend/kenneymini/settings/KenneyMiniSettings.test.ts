// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { KeyboardInput } from "../input/KeyboardInput";
import { KenneyMiniSettings } from "./KenneyMiniSettings";

describe("KenneyMiniSettings", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = `<section data-kenneymini-settings>
      <button role="switch" aria-checked="true" data-setting="letter-keys"><span>Walk</span><span class="mt-switch__state">On</span></button>
      <div data-notifications-setting>
        <button role="switch" aria-checked="false" data-setting="dm-notifications"><span>DM</span><span class="mt-switch__state">Off</span></button>
      </div></section>`;
  });

  const letters = () => document.querySelector<HTMLButtonElement>("[data-setting=letter-keys]")!;

  it("shows and saves the W A S D choice for this browser", () => {
    KeyboardInput.saveLetters(false);
    KenneyMiniSettings.mount();
    expect(letters().getAttribute("aria-checked")).toBe("false");
    expect(letters().textContent).toContain("Off");

    letters().click();
    expect(letters().getAttribute("aria-checked")).toBe("true");
    expect(letters().textContent).toContain("On");
    expect(KeyboardInput.lettersPreferred()).toBe(true);
  });

  it("hides DM notifications where the browser has no notifications", () => {
    KenneyMiniSettings.mount();
    expect(document.querySelector<HTMLElement>("[data-notifications-setting]")!.hidden).toBe(typeof Notification === "undefined");
  });
});
