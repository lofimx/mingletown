// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { ScriptSwitch } from "./ScriptSwitch";

function memory(): Storage {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as Storage;
}

const fieldset = (name: string) => `
  <fieldset data-script-switch>
    <label><input type="radio" name="${name}" value="latn" checked> Latin</label>
    <label><input type="radio" name="${name}" value="deva"> Devanagari</label>
  </fieldset>`;

describe("ScriptSwitch", () => {
  let storage: Storage;

  beforeEach(() => {
    storage = memory();
    document.body.innerHTML = `${fieldset("a")}${fieldset("b")}<span data-script-text="Jetavana" data-script-lang="pi" lang="pi-Latn">Jetavana</span>`;
  });

  const radios = (value: string) => [...document.querySelectorAll<HTMLInputElement>(`input[value=${value}]`)];
  const place = () => document.querySelector<HTMLElement>("[data-script-text]")!;

  it("shows the stored script, and writes words in it", () => {
    storage.setItem("pali.script", "deva");
    ScriptSwitch.mount(document, storage);
    expect(radios("deva").every((r) => r.checked)).toBe(true);
    expect(place().textContent).toBe("जेतवन");
    expect(place().lang).toBe("pi-Deva");
  });

  it("switching saves the choice for this browser, and updates every switch and word", () => {
    const changes: string[] = [];
    ScriptSwitch.mount(document, storage, (s) => changes.push(s));
    radios("deva")[0].click();
    expect(storage.getItem("pali.script")).toBe("deva");
    expect(radios("deva")[1].checked).toBe(true);
    expect(place().textContent).toBe("जेतवन");
    radios("latn")[1].click();
    expect(place().textContent).toBe("Jetavana");
    expect(place().lang).toBe("pi-Latn");
    expect(changes).toEqual(["deva", "latn"]);
  });
});
