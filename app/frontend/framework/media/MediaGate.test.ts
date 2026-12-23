import { describe, expect, it, vi } from "vitest";
import type { DevicePreferences, JoinChoice } from "./DevicePreferences";
import type { LocalMedia } from "./LocalMedia";
import type { SpeakerOutput } from "./SpeakerOutput";
import { MediaGate, shouldAsk } from "./MediaGate";

describe("shouldAsk", () => {
  it("asks when never asked, or when both were left off; not once either was on", () => {
    expect(shouldAsk(null)).toBe(true);
    expect(shouldAsk({ mic: false, camera: false })).toBe(true);
    expect(shouldAsk({ mic: true, camera: false })).toBe(false);
    expect(shouldAsk({ mic: false, camera: true })).toBe(false);
  });
});

function fakeMedia() {
  const listeners: (() => void)[] = [];
  const media = {
    micOn: false,
    cameraOn: false,
    start: vi.fn(async (mic: boolean, camera: boolean) => {
      media.micOn = mic;
      media.cameraOn = camera;
      for (const l of listeners) l();
    }),
    onChange: (l: () => void) => {
      listeners.push(l);
      return () => {};
    },
    change(mic: boolean, camera: boolean) {
      media.micOn = mic;
      media.cameraOn = camera;
      for (const l of listeners) l();
    },
  };
  return media;
}

function fakePrefs(choice: JoinChoice | null) {
  const prefs = { saved: choice, loadJoinChoice: () => prefs.saved, saveJoinChoice: (c: JoinChoice) => (prefs.saved = c) };
  return prefs;
}

function gate(choice: JoinChoice | null, answer: JoinChoice) {
  const media = fakeMedia();
  const prefs = fakePrefs(choice);
  let resolve: () => void = () => {};
  const ask = vi.fn(async (_host: HTMLElement, _who: string) => {
    await new Promise<void>((r) => (resolve = r));
    media.change(answer.mic, answer.camera);
    return answer;
  });
  const g = new MediaGate({} as HTMLElement, media as unknown as LocalMedia, {} as SpeakerOutput, prefs as unknown as DevicePreferences, ask);
  return { g, media, prefs, ask, answer: async () => { resolve(); await Promise.resolve(); await Promise.resolve(); } };
}

describe("MediaGate", () => {
  it("asks when the first call starts, naming who it's with, and keeps the answer", async () => {
    const { g, ask, prefs, answer } = gate(null, { mic: true, camera: true });
    g.callStarting("Security");
    g.callStarting("Mo"); // still asking: once
    expect(ask).toHaveBeenCalledOnce();
    expect(ask.mock.calls[0][1]).toBe("Security");
    await answer();
    expect(prefs.saved).toEqual({ mic: true, camera: true });
  });

  it("asks again at the next call when both were left off", async () => {
    const { g, ask, answer } = gate(null, { mic: false, camera: false });
    g.callStarting("Mo");
    await answer();
    g.callStarting("Ann");
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("starts what you turned on earlier this session without asking, once per page", async () => {
    const { g, ask, media } = gate({ mic: true, camera: false }, { mic: false, camera: false });
    g.callStarting("Mo");
    expect(ask).not.toHaveBeenCalled();
    expect(media.start).toHaveBeenCalledWith(true, false);
  });

  it("doesn't ask while the camera or mic is already on", () => {
    const { g, ask, media } = gate(null, { mic: false, camera: false });
    media.change(true, false);
    g.callStarting("Mo");
    expect(ask).not.toHaveBeenCalled();
  });

  it("keeps what you switch with the call controls afterwards: both off means asking again", async () => {
    const { g, ask, media, prefs, answer } = gate(null, { mic: true, camera: true });
    g.callStarting("Mo");
    await answer();
    media.change(false, false);
    expect(prefs.saved).toEqual({ mic: false, camera: false });
    g.callStarting("Ann");
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("switching on with the call controls before any call is an answer: kept, and nothing is asked", () => {
    const { g, ask, media, prefs } = gate(null, { mic: false, camera: false });
    media.change(false, true);
    expect(prefs.saved).toEqual({ mic: false, camera: true });
    g.callStarting("Mo");
    expect(ask).not.toHaveBeenCalled();
  });

  it("a change with everything off before anything was asked here doesn't forget the session's choice", () => {
    const { media, prefs } = gate({ mic: true, camera: true }, { mic: false, camera: false });
    media.change(false, false); // e.g. a device was plugged in
    expect(prefs.saved).toEqual({ mic: true, camera: true });
  });

  it("the prompt's preview isn't a choice until it's answered", async () => {
    const { g, media, prefs, answer } = gate(null, { mic: false, camera: false });
    g.callStarting("Mo");
    media.change(true, true); // the preview starts both
    expect(prefs.saved).toBeNull();
    await answer();
    expect(prefs.saved).toEqual({ mic: false, camera: false });
  });
});
