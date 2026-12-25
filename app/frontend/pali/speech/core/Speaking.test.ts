import { describe, expect, it } from "vitest";
import { phonemise } from "../phonemise";
import { deviceVoice, hearingTrouble, parseVoice, parseWorldSpeech, SLOW, speakRequest, voiceOn, welcome, worldChoice, worldEngines } from "./Speaking";

const speech = parseWorldSpeech({
  browser: [
    { id: "kitten-nano", label: "Kitten TTS 2 Nano", kind: "kitten", licence: "Apache-2.0", url: "/pali/speech/kitten-nano/", installed: true, languages: ["pi", "sa", "hi"], settings: { model: "m.onnx" } },
    { id: "kitten-mini", label: "French", kind: "kitten", licence: "Apache-2.0", url: "/pali/speech/kitten-mini/", installed: true, languages: ["fr"], settings: {} },
    { id: "browser-voice", label: "The device's own voices", kind: "web_speech", licence: "the device's", url: "/x/", installed: false, languages: ["pi", "sa", "hi", "fr", "ja"], settings: {} },
    { id: "kokoro", kind: "kokoro" },
  ],
  defaults: { pi: { engine: "kitten-nano", voice: "priya" } },
});
const [KITTEN, FRENCH, DEVICE] = worldEngines(speech, true);
const ARJUN = { name: "arjun", pali: null, speed: 1 };

describe("Speaking", () => {
  it("reads an NPC's voice, keeping its speed sensible", () => {
    expect(parseVoice({ name: "arjun", speed: 1.1 })).toEqual({ name: "arjun", pali: null, speed: 1.1 });
    expect(parseVoice({ name: "arjun", speed: 9 })).toEqual(ARJUN);
    expect(parseVoice({ name: "gabriel", pali: "vikram" })).toEqual({ name: "gabriel", pali: "vikram", speed: 1 });
    expect(parseVoice({})).toBeNull();
    expect(parseVoice(null)).toBeNull();
  });

  it("gives Kitten phonemes and device voices Devanagari, at the voice's speed or slower", async () => {
    const said = { text: "Evaṃ me sutaṃ.", code: "pi" as const };
    const phonemes = await phonemise(said);
    expect(phonemes).not.toBe("");
    const request = speakRequest(said, phonemes, { ...ARJUN, name: "vikram", speed: 0.9 }, KITTEN);
    expect(request).toMatchObject({ latin: "evaṃ me sutaṃ.", phonemes, feed: "phonemes", voice: "vikram", speed: 0.9, locale: "hi-IN" });
    expect(request.devanagari).toContain("एवं");
    expect(speakRequest({ text: "namaste", code: "hi" }, "", null, DEVICE, { slow: true })).toMatchObject({ speed: SLOW, feed: "devanagari" });
  });

  it("reads Hindi lines given in Devanagari", () => {
    expect(speakRequest({ text: "नमस्ते", code: "hi" }, "", null, KITTEN)).toMatchObject({ latin: "namaste", devanagari: "नमस्ते" });
  });

  it("French and Japanese go to device voices as they're written, to a voice of the place", () => {
    expect(speakRequest({ text: "Où est l'école?", code: "fr" }, "", null, DEVICE, { french: "fr-CA" })).toMatchObject({ text: "Où est l'école?", feed: "text", locale: "fr-CA" });
    expect(speakRequest(welcome("modern", "japan"), "joːkoso!", null, DEVICE)).toMatchObject({ text: "ようこそ！", locale: "ja-JP" });
  });

  it("someone abroad speaks Pali with their Pali voice", () => {
    const mathieu = { name: "gabriel", pali: "arjun", speed: 1 };
    expect(speakRequest({ text: "namo", code: "pi" }, "", mathieu, KITTEN).voice).toBe("arjun");
    expect(speakRequest({ text: "Salut", code: "fr" }, "", mathieu, FRENCH).voice).toBe("gabriel");
  });

  it("picks the device's voice of the country first, then of the language", () => {
    const voices = [{ lang: "en-US" }, { lang: "fr-FR" }, { lang: "fr_CA" }];
    expect(deviceVoice(voices, "fr-CA")?.lang).toBe("fr_CA");
    expect(deviceVoice(voices.slice(0, 2), "fr-CA")?.lang).toBe("fr-FR");
    expect(deviceVoice(voices, "ja-JP")).toBeUndefined();
  });

  it("never picks a cloud voice the browser lists among the device's", () => {
    const google = { lang: "ja-JP", localService: false };
    expect(deviceVoice([google], "ja-JP")).toBeUndefined();
    expect(deviceVoice([google, { lang: "ja", localService: true }], "ja-JP")?.lang).toBe("ja");
  });

  it("keeps only engines the world may use", () => {
    expect(speech.browser.map((e) => e.id)).toEqual(["kitten-nano", "kitten-mini", "browser-voice"]);
  });

  it("chooses the configured engine, else Kitten, else the device's voices, else nothing", () => {
    expect(worldChoice(speech, "pi", false)).toEqual({ engine: "kitten-nano", voice: "priya" });
    expect(worldChoice(speech, "hi", true)).toEqual({ engine: "kitten-nano" });
    expect(worldChoice(speech, "fr", false)).toEqual({ engine: "kitten-mini" });
    expect(worldChoice(speech, "ja", true)).toEqual({ engine: "browser-voice" });
    expect(worldChoice(speech, "ja", false)).toBeNull();
    expect(worldChoice(speech, "pi", true, "browser-voice")).toEqual({ engine: "browser-voice" }); // the player's
    expect(worldChoice(speech, "pi", false, "browser-voice")).toEqual({ engine: "kitten-nano", voice: "priya" });
    expect(worldChoice(speech, "pi", true, "kitten-mini")).toEqual({ engine: "kitten-nano", voice: "priya" }); // it speaks only French here
    const bare = parseWorldSpeech({ browser: [{ ...speech.browser[0], installed: false }, speech.browser[2]], defaults: {} });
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

  it("welcomes you in the first language spoken there, in words its voices can say", async () => {
    expect(welcome("ancient", "india")).toEqual({ text: "Sāgataṃ!", code: "pi" });
    expect(await phonemise(welcome("modern", "india"))).toBe("sʋaːɡət hɛː!");
    expect([welcome("modern", "quebec").code, welcome("modern", "france").code]).toEqual(["fr", "fr"]);
    expect(await phonemise(welcome("modern", "japan"))).toBe("joːkoso!");
  });
});
