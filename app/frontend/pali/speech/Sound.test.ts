import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sound } from "./Sound";

/** An audio element as Safari has it: silent until it's played in a tap; then it plays anything. */
class SafariAudio extends EventTarget {
  src = "";
  blessed = false;
  tapping = false;
  played: string[] = [];
  play(): Promise<void> {
    this.blessed ||= this.tapping;
    if (!this.blessed) return Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" }));
    this.played.push(this.src);
    this.dispatchEvent(new Event("playing"));
    return Promise.resolve();
  }
  pause(): void {}
}

const clip = () => new Blob(["x"]);

describe("Sound", () => {
  let audio: SafariAudio, page: EventTarget, sound: Sound;
  let urls = 0; // never the same twice
  const tap = (kind = "touchend") => {
    audio.tapping = true;
    page.dispatchEvent(new Event(kind));
    audio.tapping = false;
  };

  beforeEach(() => {
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${++urls}`);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    audio = new SafariAudio();
    page = new EventTarget();
    sound = new Sound(audio as unknown as HTMLAudioElement, page);
  });

  it("plays a line that's ready long after the last tap", async () => {
    tap();
    const heard: boolean[] = [];
    expect(await sound.play(clip(), (s) => heard.push(s))).toBe("played");
    expect(audio.played.at(-1)).toBe(audio.src);
    expect(heard).toEqual([true]);
    sound.stop();
    expect(heard).toEqual([true, false]);
  });

  it("keeps what it may not play yet for the next tap or key", async () => {
    expect(await sound.play(clip())).toBe("waiting");
    const line = audio.src;
    page.dispatchEvent(new Event("pointerup")); // not enough for this browser
    await Promise.resolve();
    await Promise.resolve();
    tap("click");
    expect(audio.played).toEqual([line]);
  });

  it("doesn't play what was stopped while it waited", async () => {
    await sound.play(clip());
    const line = audio.src;
    sound.stop();
    tap();
    expect(audio.played).not.toContain(line);
  });

  it("doesn't cut a line short when you tap", async () => {
    tap();
    await sound.play(clip());
    const line = audio.src;
    tap();
    expect(audio.src).toBe(line);
  });
});
