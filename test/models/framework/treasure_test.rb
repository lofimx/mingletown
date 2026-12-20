require "test_helper"

# Odds from A Link to the Past (see beans/2026-12-18-action-button.md and the plan).
class Framework::TreasureTest < ActiveSupport::TestCase
  Treasure = Framework::Treasure

  def rolls(kind, n = 4000, seed: 1)
    rng = Random.new(seed)
    turn = 0
    Array.new(n) do
      coins, turn = Treasure.roll(kind, rng: rng, turn: turn)
      coins
    end
  end

  def share(list, &) = list.count(&).fdiv(list.size)

  test "pots, sacks, baskets and small boxes: a quarter of the time, one coin" do
    coins = rolls("small")
    assert_in_delta 0.25, share(coins, &:positive?), 0.03
    assert_equal [ 0, 1 ], coins.uniq.sort
  end

  test "barrels and crates: half the time, the next of ALttP's rupee pack slots" do
    coins = rolls("barrel")
    assert_in_delta 0.5, share(coins, &:positive?), 0.03
    assert_equal Treasure::BARREL_SLOTS.first(4), coins.select(&:positive?).first(4)
    assert_in_delta 47 / 16.0, coins.sum.fdiv(coins.size), 0.3
  end

  test "the barrel rotation carries on from the turn it's given" do
    rng = Object.new.tap { def it.rand = 0.0 } # always finds something
    assert_equal [ 20, 4 ], Treasure.roll("barrel", rng: rng, turn: 3)
    assert_equal [ 5, 0 ], Treasure.roll("barrel", rng: rng, turn: 7)
  end

  test "chests always pay: 20, 50, 100 or 300, mostly 20" do
    coins = rolls("chest")
    assert_equal [ 20, 50, 100, 300 ], coins.uniq.sort
    assert_in_delta 0.70, share(coins) { it == 20 }, 0.03
    assert_in_delta 0.02, share(coins) { it == 300 }, 0.01
  end

  test "big chests pay 50, 100 or 300" do
    coins = rolls("big_chest")
    assert_equal [ 50, 100, 300 ], coins.uniq.sort
    assert_in_delta 0.10, share(coins) { it == 300 }, 0.02
  end

  test "weapon racks hold weapons, never coins" do
    assert_equal [ 0 ], rolls("rack", 50).uniq
  end

  test "an unknown kind is a programming error" do
    assert_raises(ArgumentError) { Treasure.roll("grass", rng: Random.new, turn: 0) }
  end
end
