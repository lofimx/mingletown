import { describe, expect, it } from "vitest";
import { COIN_MS, coinRise } from "./CoinRise";

describe("coinRise", () => {
  it("rises, then fades, then is gone", () => {
    expect(coinRise(0, false)).toEqual({ rise: 0, alpha: 1 });
    expect(coinRise(1000, false)).toEqual({ rise: 0.9, alpha: 1 });
    expect(coinRise(1300, false)?.alpha).toBeCloseTo(0.5);
    expect(coinRise(COIN_MS, false)).toBeNull();
  });

  it("holds still with reduced motion", () => {
    expect(coinRise(0, true)).toEqual({ rise: 0.45, alpha: 1 });
    expect(coinRise(1500, true)).toEqual({ rise: 0.45, alpha: 1 });
    expect(coinRise(COIN_MS, true)).toBeNull();
  });
});
