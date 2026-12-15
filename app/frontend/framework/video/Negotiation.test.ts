import { describe, expect, it } from "vitest";
import { shouldInitiate } from "./Negotiation";

describe("shouldInitiate", () => {
  it("picks exactly one initiator per pair", () => {
    expect(shouldInitiate("alice", "bob")).toBe(true);
    expect(shouldInitiate("bob", "alice")).toBe(false);
  });

  it("ignores case", () => {
    expect(shouldInitiate("Alice", "bob")).toBe(true);
    expect(shouldInitiate("bob", "ALICE")).toBe(false);
  });
});
