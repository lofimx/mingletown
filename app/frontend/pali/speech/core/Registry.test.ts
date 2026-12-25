import { describe, expect, it } from "vitest";
import { grouped, resolve, type EngineInfo } from "./Registry";

const engine = (id: string, where: "browser" | "cloud", more: Partial<EngineInfo> = {}): EngineInfo => ({
  id, label: id, where, licence: "Apache-2.0", labOnly: false, languages: ["pi", "sa", "hi"], feeds: ["phonemes"], available: true, ...more,
});
const engines = [
  engine("kitten-nano", "browser"),
  engine("piper", "browser", { labOnly: true }),
  engine("browser-voice", "browser", { languages: ["hi"] }),
  engine("cloud", "cloud", { available: false }),
];

describe("Registry", () => {
  it("uses the lab's override, else the default, else the first engine for the language", () => {
    expect(resolve(engines, "pi", { pi: { engine: "kitten-nano", voice: "priya" } }, { engine: "piper", voice: "pratham" })).toEqual({ engine: "piper", voice: "pratham" });
    expect(resolve(engines, "pi", { pi: { engine: "kitten-nano", voice: "priya" } })).toEqual({ engine: "kitten-nano", voice: "priya" });
    expect(resolve(engines, "hi", {})).toEqual({ engine: "kitten-nano" });
  });

  it("skips engines that aren't installed, don't speak the language, or are lab-only in the world", () => {
    expect(resolve(engines, "pi", { pi: { engine: "cloud" } })).toEqual({ engine: "kitten-nano" });
    expect(resolve(engines, "pi", {}, { engine: "browser-voice" })).toEqual({ engine: "kitten-nano" });
    expect(resolve(engines, "pi", {}, { engine: "piper" }, { world: true })).toEqual({ engine: "kitten-nano" });
    expect(resolve([engines[3]], "pi", {})).toBeNull();
  });

  it("groups engines in the browser before the cloud", () => {
    expect(grouped(engines, "hi").map((g) => [g.where, g.engines.map((e) => e.id)])).toEqual([
      ["browser", ["kitten-nano", "piper", "browser-voice"]],
      ["cloud", ["cloud"]],
    ]);
  });
});
