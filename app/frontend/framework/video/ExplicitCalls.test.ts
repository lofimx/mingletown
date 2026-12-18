import { describe, expect, it } from "vitest";
import { mergeThreads } from "./ExplicitCalls";

describe("mergeThreads", () => {
  it("adopts a thread when you have none, keeps yours when none arrives", () => {
    expect(mergeThreads(null, "b")).toBe("b");
    expect(mergeThreads("a", null)).toBe("a");
  });

  it("keeps the smaller token when two groups merge (order-independent)", () => {
    expect(mergeThreads("a", "b")).toBe("a");
    expect(mergeThreads("b", "a")).toBe("a");
  });
});
