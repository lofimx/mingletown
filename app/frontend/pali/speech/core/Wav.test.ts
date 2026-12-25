import { describe, expect, it } from "vitest";
import { encodeWav, mono, resample, wavInfo } from "./Wav";

describe("Wav", () => {
  it("writes 16-bit mono PCM that reads back with its format and length", () => {
    const wav = encodeWav(Float32Array.from([0, 0.5, -1, 2]), 16000);
    expect(wavInfo(wav)).toEqual({ sampleRate: 16000, channels: 1, bits: 16, frames: 4, seconds: 4 / 16000 });
    const pcm = new Int16Array(wav, 44);
    expect([...pcm]).toEqual([0, 16384, -32767, 32767]); // clipped, not wrapped
  });

  it("refuses what isn't a WAV", () => {
    expect(() => wavInfo(new TextEncoder().encode("OggS....").buffer)).toThrow(/not a WAV/);
  });

  it("resamples linearly to the ASR rate", () => {
    expect([...resample(Float32Array.from([0, 1, 0, -1]), 48000, 24000)]).toEqual([0, 0]);
    expect([...resample(Float32Array.from([0, 1]), 16000, 32000)]).toEqual([0, 0.5, 1, 1]);
    expect(resample(Float32Array.from([0.1]), 16000, 16000)[0]).toBeCloseTo(0.1);
  });

  it("mixes stereo down to mono", () => {
    expect([...mono([Float32Array.from([1, 0]), Float32Array.from([0, 1])])]).toEqual([0.5, 0.5]);
  });
});
