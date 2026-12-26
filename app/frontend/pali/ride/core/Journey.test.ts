import { describe, expect, it } from "vitest";
import { Journey } from "./Journey";

const SECONDS = { slow: 300, normal: 180, fast: 60 };
const start = (state: object = {}) => Journey.parse(state, SECONDS);

describe("Journey", () => {
  it("takes three minutes, five when slow, one when fast", () => {
    expect(start().after(90).progress).toBeCloseTo(0.5);
    expect(start({ speed: "slow" }).after(150).progress).toBeCloseTo(0.5);
    expect(start({ speed: "fast" }).after(30).progress).toBeCloseTo(0.5);
    const there = start().after(500);
    expect([there.progress, there.arrived]).toEqual([1, true]);
  });

  it("slow and fast turn each other off, and pressed again go back to normal", () => {
    const slow = start().press("slow");
    expect([slow.isOn("slow"), slow.isOn("fast"), slow.speed]).toEqual([true, false, "slow"]);
    const fast = slow.press("fast");
    expect([fast.isOn("slow"), fast.isOn("fast")]).toEqual([false, true]);
    expect(fast.press("fast").speed).toBe("normal");
    expect(fast.lively).toBeGreaterThan(start().lively);
  });

  it("lying back and sleeping leave the speed alone", () => {
    const ride = start({ speed: "fast" }).press("reclined").press("asleep");
    expect(ride.report()).toEqual({ progress: 0, speed: "fast", reclined: true, asleep: true });
    expect(ride.press("asleep").asleep).toBe(false);
  });

  it("a merveille from halfway, and one of everything", () => {
    expect(start().refusal("merveille")).toBe("early");
    expect(start({ progress: 0.5 }).refusal("merveille")).toBeNull();
    expect(start().refusal("meal")).toBeNull();
    const fed = start({ progress: 0.3, speed: "slow" }).given({ progress: 0.1, meal: true });
    expect([fed.refusal("meal"), fed.refusal("snack"), fed.progress, fed.speed]).toEqual(["had", null, 0.3, "slow"]);
  });

  it("makes sense of nonsense", () => {
    expect(start({ progress: "far", speed: "warp", asleep: 1 }).report()).toEqual({ progress: 0, speed: "normal", reclined: false, asleep: false });
    expect(Journey.parse(null, SECONDS).progress).toBe(0);
  });
});
