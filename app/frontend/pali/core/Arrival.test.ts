import { describe, expect, it } from "vitest";
import { arrival } from "./Arrival";

describe("arrival", () => {
  it("says where and when you are, and who's here", () => {
    expect(arrival("Jetavana", "the time of the Buddha", [])).toBe("You're in Jetavana, in the time of the Buddha. Nobody else is here yet.");
    expect(arrival("Dhamma Suttama", "Québec, today", [])).toBe("You're in Dhamma Suttama, Québec, today. Nobody else is here yet.");
    expect(arrival("Dhamma Sineru", "today", ["Ada", "Bo"])).toBe("You're in Dhamma Sineru, today, with Ada and Bo.");
  });
});
