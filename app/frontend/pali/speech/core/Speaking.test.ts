import { describe, expect, it } from "vitest";
import { hearingTrouble, parseVoice, parseWorldSpeech, SLOW, speakRequest, voiceOn, WELCOME, worldChoice } from "./Speaking";

const speech = parseWorldSpeech({
  browser: [
    { id: "kitten-nano", label: "Kitten TTS 2 Nano", kind: "kitten", licence: "Apache-2.0", url: "/pali/speech/kitten-nano/", installed: true, settings: { model: "m.onnx" } },
    { id: "browser-voice", label: "The device's own voices", kind: "web_speech", licence: "the device's", url: "/x/", installed: false, settings: {} },
    { id: "kokoro", kind: "kokoro" },
  ],
  defaults: { pi: { engine: "kitten-nano", voice: "priya" } },
});

describe("Speaking", () => {
  it("reads an NPC's voice, keeping its speed sensible", () => {
    expect(parseVoice({ name: "arjun", speed: 1.1 })).toEqual({ name: "arjun", speed: 1.1 });
    expect(parseVoice({ name: "arjun", speed: 9 })).toEqual({ name: "arjun", speed: 1 });
    expect(parseVoice({})).toBeNull();
    expect(parseVoice(null)).toBeNull();
  });

  it("turns a line into phonemes for Kitten, Devanagari for the device, at the voice's speed or slower", () => {
    const request = speakRequest("Evaṃ me sutaṃ.", "pi", { name: "vikram", speed: 0.9 }, "phonemes");
    expect(request.latin).toBe("evaṃ me sutaṃ.");
    expect(request.devanagari).toContain("एवं");
    expect(request.phonemes).not.toBe("");
    expect([request.voice, request.speed]).toEqual(["vikram", 0.9]);
    expect(speakRequest("namaste", "hi", null, "devanagari", { slow: true }).speed).toBe(SLOW);
  });

  it("reads Hindi lines given in Devanagari", () => {
    const request = speakRequest("नमस्ते", "hi", null, "phonemes");
    expect(request.latin).toBe("namaste");
    expect(request.devanagari).toBe("नमस्ते");
  });

  it("keeps only engines the world may use", () => {
    expect(speech.browser.map((e) => e.id)).toEqual(["kitten-nano", "browser-voice"]);
  });

  it("chooses the configured engine, else Kitten, else the device's voices, else nothing", () => {
    expect(worldChoice(speech, "pi", false)).toEqual({ engine: "kitten-nano", voice: "priya" });
    expect(worldChoice(speech, "hi", true)).toEqual({ engine: "kitten-nano" });
    const bare = parseWorldSpeech({ browser: [{ ...speech.browser[0], installed: false }, speech.browser[1]], defaults: {} });
    expect(worldChoice(bare, "hi", true)).toEqual({ engine: "browser-voice" });
    expect(worldChoice(bare, "hi", false)).toBeNull();
  });

  it("speaks unless switched off", () => {
    expect(voiceOn(null)).toBe(true);
    expect(voiceOn("on")).toBe(true);
    expect(voiceOn("off")).toBe(false);
  });

  it("says what went wrong hearing you, and that typing still works", () => {
    for (const error of ["microphone", "tired", "too_long", "unavailable", "nothing", "not_heard", "500"]) {
      expect(hearingTrouble(error)).toMatch(/\.$/);
    }
    expect(hearingTrouble("microphone")).toContain("type");
  });

  it("welcomes you in each era's first language, in words its voices can say", () => {
    expect(speakRequest(WELCOME.ancient.text, WELCOME.ancient.code, null, "phonemes").latin).toBe("sāgataṃ!");
    expect(speakRequest(WELCOME.modern.text, WELCOME.modern.code, null, "phonemes").latin).toBe("svāgata hai!");
  });
});
