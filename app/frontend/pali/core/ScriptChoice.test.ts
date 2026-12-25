import { describe, expect, it } from "vitest";
import { DEFAULT_SCRIPT, parseScript, written } from "./ScriptChoice";

describe("parseScript", () => {
  it("reads what was stored, defaulting to Latin", () => {
    expect(parseScript("deva")).toBe("deva");
    expect(parseScript("latn")).toBe("latn");
    expect(parseScript(null)).toBe(DEFAULT_SCRIPT);
    expect(parseScript("klingon")).toBe("latn");
  });
});

describe("written", () => {
  it("keeps canonical Latin as it is, marked as Latin", () => {
    expect(written("Jetavana", "pi", "latn")).toEqual({ text: "Jetavana", lang: "pi-Latn" });
  });

  it("writes Devanagari, marked so screen readers don't read it as English", () => {
    expect(written("Dhamma Sineru", "pi", "deva")).toEqual({ text: "धम्म सिनेरु", lang: "pi-Deva" });
    expect(written("Gāma", "pi", "deva")).toEqual({ text: "गाम", lang: "pi-Deva" });
  });
});
