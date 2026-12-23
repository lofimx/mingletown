import { describe, expect, it } from "vitest";
import { SpriteFrames } from "./SpriteFrames";

describe("SpriteFrames", () => {
  const frames = new SpriteFrames(["PLAYA1", "PLAYA2A8", "PLAYA3A7", "PLAYA4A6", "PLAYA5", "BAR1A0", "BAR1B0"]);

  it("draws a thing facing you from the front, and from behind when it faces away", () => {
    // The viewer looks east at a thing facing west (back at them).
    expect(frames.pick("PLAY", "A", 0, Math.PI)).toEqual({ lump: "PLAYA1", flip: false });
    expect(frames.pick("PLAY", "A", 0, 0)).toEqual({ lump: "PLAYA5", flip: false });
  });

  it("mirrors the views a lump doubles for", () => {
    // Doom: rotation = (viewer-to-thing angle - thing angle + 202.5°) / 45° + 1.
    expect(frames.pick("PLAY", "A", 0, Math.PI - Math.PI / 4)).toEqual({ lump: "PLAYA2A8", flip: false });
    expect(frames.pick("PLAY", "A", 0, Math.PI + Math.PI / 4)).toEqual({ lump: "PLAYA2A8", flip: true });
  });

  it("uses rotation 0 from everywhere, and says when a frame is missing", () => {
    expect(frames.pick("BAR1", "B", 1, 2)).toEqual({ lump: "BAR1B0", flip: false });
    expect(frames.has("BAR1", "C")).toBe(false);
    expect(frames.pick("BAR1", "C")).toBeNull();
  });
});
