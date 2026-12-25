// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { Scripts } from "../core/ScriptChoice";
import { PLAIN } from "../core/Writing";
import { SCRIPT_EVENT, ScriptSwitch } from "./ScriptSwitch";

function memory(): Storage {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as Storage;
}

const fieldset = (family: string, name: string, values: string[]) => `
  <fieldset data-script-switch="${family}">${values.map((v) => `<label><input type="radio" name="${name}" value="${v}"> ${v}</label>`).join("")}</fieldset>`;

describe("ScriptSwitch", () => {
  let storage: Storage;

  beforeEach(() => {
    storage = memory();
    document.body.innerHTML = `${fieldset("indic", "a", ["latn", "deva"])}${fieldset("indic", "b", ["latn", "deva"])}${fieldset("ja", "c", ["jpan", "latn"])}
      <span id="jetavana" data-script-text="Jetavana" data-script-lang="pi" lang="pi-Latn">Jetavana</span>
      <span id="mutsuzawa" data-script-text="睦沢" data-script-lang="ja" data-script-reading="むつざわ" lang="ja">睦沢</span>
      <span id="montebello" data-script-text="Montebello" data-script-lang="fr">Montebello</span>`;
  });

  const radios = (family: string, value: string) => [...document.querySelectorAll<HTMLInputElement>(`[data-script-switch=${family}] input[value=${value}]`)];
  const shown = (id: string) => {
    const el = document.getElementById(id)!;
    return [el.textContent, el.lang];
  };

  it("shows the stored script, and writes words in it", () => {
    storage.setItem("pali.script", "deva");
    ScriptSwitch.mount(document, PLAIN, storage);
    expect(radios("indic", "deva").every((r) => r.checked)).toBe(true);
    expect(radios("ja", "jpan")[0].checked).toBe(true);
    expect(shown("jetavana")).toEqual(["जेतवन", "pi-Deva"]);
  });

  it("switching saves the choice for this browser, and updates every switch and word", () => {
    const changes: Scripts[] = [];
    const listener = (e: Event) => changes.push((e as CustomEvent<Scripts>).detail);
    document.addEventListener(SCRIPT_EVENT, listener);
    ScriptSwitch.mount(document, PLAIN, storage);
    radios("indic", "deva")[0].click();
    expect(storage.getItem("pali.script")).toBe("deva");
    expect(radios("indic", "deva")[1].checked).toBe(true);
    expect(shown("jetavana")).toEqual(["जेतवन", "pi-Deva"]);
    radios("indic", "latn")[1].click();
    expect(shown("jetavana")).toEqual(["Jetavana", "pi-Latn"]);
    expect(changes).toEqual([{ indic: "deva", ja: "jpan" }, { indic: "latn", ja: "jpan" }]);
    document.removeEventListener(SCRIPT_EVENT, listener);
  });

  it("Japanese has its own switch, and is written for the player's level", () => {
    ScriptSwitch.mount(document, { ...PLAIN, reader: { level: 2, known: new Set() } }, storage);
    expect(document.querySelector("#mutsuzawa ruby rt")?.textContent).toBe("むつざわ");
    radios("ja", "latn")[0].click();
    expect(storage.getItem("pali.script.ja")).toBe("latn");
    expect(shown("mutsuzawa")).toEqual(["mutsuzawa", "ja-Latn"]);
    expect(shown("jetavana")[1]).toBe("pi-Latn");
  });

  it("French is marked as the French of the place", () => {
    ScriptSwitch.mount(document, { ...PLAIN, french: "fr-CA" }, storage);
    expect(shown("montebello")).toEqual(["Montebello", "fr-CA"]);
  });
});
