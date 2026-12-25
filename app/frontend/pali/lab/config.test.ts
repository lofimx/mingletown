import { describe, expect, it } from "vitest";
import { browserInfo, cloudInfo, comparisonSet, recognisers, type CloudModels, type LabConfig } from "./config";

const config = {
  browser: [],
  chat_models: ["google/gemini-3.8-flash", "slow/omni"],
  chat_compare: ["google/gemini-3.8-flash"],
  stt_compare: ["openai/gpt-4o-transcribe", "gone/model", "nvidia/parakeet-tdt-0.6b-v3"],
  open_weights: { "nvidia/parakeet-tdt-0.6b-v3": { licence: "CC BY 4.0", tier: "open" } },
  defaults: { tts: {}, asr: {} },
  local_asr: true,
  cloud: true,
  consent: "",
  languages: [],
  urls: { models: "", speeches: "", transcriptions: "", ratings: "", clips: "" },
} satisfies LabConfig;
const models: CloudModels = { tts: [], stt: [{ id: "openai/gpt-4o-transcribe", name: "GPT-4o Transcribe", keyterms: true }, { id: "nvidia/parakeet-tdt-0.6b-v3", name: "Parakeet", keyterms: false }] };

describe("lab config", () => {
  it("browser engines take phonemes and need their files; the device's voices take text and need speech synthesis", () => {
    const kitten = browserInfo({ id: "kitten-nano", label: "Kitten", kind: "kitten", licence: "Apache-2.0", lab_only: false, languages: ["pi", "sa", "hi"], url: "", installed: false, settings: {} }, true);
    expect([kitten.feeds, kitten.available]).toEqual([["phonemes"], false]);
    const device = browserInfo({ id: "browser-voice", label: "Device", kind: "web_speech", licence: "", lab_only: false, languages: ["pi", "sa", "hi"], url: "", installed: true, settings: {} }, false);
    expect([device.feeds, device.available]).toEqual([["devanagari", "latin", "text"], false]);
  });

  it("cloud engines are available only when OpenRouter is configured", () => {
    expect(cloudInfo({ id: "hexgrad/kokoro-82m", name: "Kokoro" }, false)).toMatchObject({ id: "cloud:hexgrad/kokoro-82m", where: "cloud", available: false });
  });

  it("offers the local server, then open-weight models with their licences, then proprietary ones (saying which take keyterms)", () => {
    expect(recognisers(config, models).map((r) => [r.group, r.id, r.label])).toEqual([
      ["Self-hosted", "local", "Local ASR server"],
      ["Open weights", "stt:nvidia/parakeet-tdt-0.6b-v3", "Parakeet, CC BY 4.0"],
      ["Proprietary", "stt:openai/gpt-4o-transcribe", "GPT-4o Transcribe, takes keyterms"],
      ["Proprietary", "chat:google/gemini-3.8-flash", "google/gemini-3.8-flash (audio-in chat)"],
      ["Proprietary", "chat:slow/omni", "slow/omni (audio-in chat)"],
    ]);
  });

  it("the comparison set runs open weights first, only the chat models chosen for it, and skips STT models OpenRouter no longer lists", () => {
    expect(comparisonSet(config, models)).toEqual(["local", "stt:nvidia/parakeet-tdt-0.6b-v3", "stt:openai/gpt-4o-transcribe", "chat:google/gemini-3.8-flash"]);
  });
});
