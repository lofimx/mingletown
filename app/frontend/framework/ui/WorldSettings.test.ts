// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { KeyboardInput } from "../input/KeyboardInput";
import { WorldSettings } from "./WorldSettings";

const section = (world: string) => `<section data-world-settings="${world}">
  <button role="switch" aria-checked="true" data-setting="letter-keys"><span>Walk</span><span class="mt-switch__state">On</span></button>
  <div data-notifications-setting>
    <button role="switch" aria-checked="false" data-setting="dm-notifications"><span>DM</span><span class="mt-switch__state">Off</span></button>
  </div></section>`;

describe("WorldSettings", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = section("one") + section("two");
  });

  const letters = () => [...document.querySelectorAll<HTMLButtonElement>("[data-setting=letter-keys]")];

  it("shows and saves the W A S D choice for this browser", () => {
    KeyboardInput.saveLetters(false);
    WorldSettings.mount();
    expect(letters()[0].getAttribute("aria-checked")).toBe("false");
    expect(letters()[0].textContent).toContain("Off");

    letters()[0].click();
    expect(letters()[0].getAttribute("aria-checked")).toBe("true");
    expect(KeyboardInput.lettersPreferred()).toBe(true);
  });

  it("keeps every world's copy of a shared switch in step", () => {
    WorldSettings.mount();
    expect(letters().map((b) => b.getAttribute("aria-checked"))).toEqual(["false", "false"]); // off by default
    letters()[1].click();
    expect(letters().map((b) => b.getAttribute("aria-checked"))).toEqual(["true", "true"]);
    expect(letters()[0].textContent).toContain("On");
  });

  it("mounts each section once, however many worlds call it", () => {
    WorldSettings.mount();
    WorldSettings.mount();
    letters()[0].click();
    expect(KeyboardInput.lettersPreferred()).toBe(true); // toggled once, not twice
  });

  it("hides DM notifications where the browser has no notifications", () => {
    WorldSettings.mount();
    expect(document.querySelector<HTMLElement>("[data-notifications-setting]")!.hidden).toBe(typeof Notification === "undefined");
  });
});
