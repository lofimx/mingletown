import { describe, expect, it } from "vitest";
import { MoveReporter } from "./MoveReporter";

describe("MoveReporter", () => {
  it("reports the first observation", () => {
    const [, report] = MoveReporter.start().observe({ x: 1, z: 2 }, 0, 0);
    expect(report).toEqual({ x: 1, z: 2, facing: 0 });
  });

  it("throttles reports while moving", () => {
    let r = MoveReporter.start(100);
    [r] = r.observe({ x: 1, z: 1 }, 0, 0);
    const [, early] = r.observe({ x: 1.1, z: 1 }, 0, 50);
    const [, onTime] = r.observe({ x: 1.2, z: 1 }, 0, 100);
    expect(early).toBeNull();
    expect(onTime).toEqual({ x: 1.2, z: 1, facing: 0 });
  });

  it("doesn't repeat an unchanged position", () => {
    let r = MoveReporter.start(100);
    [r] = r.observe({ x: 1, z: 1 }, 0, 0);
    expect(r.observe({ x: 1, z: 1 }, 0, 500)[1]).toBeNull();
  });

  it("eventually reports where we came to rest", () => {
    let r = MoveReporter.start(100);
    [r] = r.observe({ x: 1, z: 1 }, 0, 0);
    expect(r.observe({ x: 1.05, z: 1 }, 0, 20)[1]).toBeNull(); // throttled
    expect(r.observe({ x: 1.05, z: 1 }, 0, 120)[1]).toEqual({ x: 1.05, z: 1, facing: 0 });
  });
});
