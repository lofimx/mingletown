import { describe, expect, it } from "vitest";
import { listOf } from "./lists";

describe("listOf", () => {
  it("joins names the way you'd say them", () => {
    expect(listOf([])).toBe("");
    expect(listOf(["Bob"])).toBe("Bob");
    expect(listOf(["Bob", "Carol"])).toBe("Bob and Carol");
    expect(listOf(["Bob", "Carol", "Dan"])).toBe("Bob, Carol and Dan");
  });
});
