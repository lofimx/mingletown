import { describe, expect, it } from "vitest";
import { DEFAULT_SCRIPTS, parseScripts } from "./ScriptChoice";

describe("parseScripts", () => {
  it("reads what was stored for each switch, defaulting to Latin, and Japanese as written", () => {
    expect(parseScripts({ indic: "deva", ja: "latn" })).toEqual({ indic: "deva", ja: "latn" });
    expect(parseScripts({ indic: null, ja: null })).toEqual(DEFAULT_SCRIPTS);
    expect(parseScripts({ indic: "klingon", ja: "deva" })).toEqual({ indic: "latn", ja: "jpan" });
  });
});
