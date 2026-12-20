require "test_helper"

# Weapon stats and finds (plans/2026-12-19-3-weapons-and-inventory.md).
class Framework::WeaponsTest < ActiveSupport::TestCase
  Weapons = Framework::Weapons

  # Something with #rand that returns the given numbers in turn.
  class Fixed
    def initialize(*values) = @values = values
    def rand = @values.shift
  end

  test "every weapon has a name, a to-hit bonus, reach and a rarity" do
    sword = Weapons.get("sword")
    assert_equal [ "Sword", 0.15, 0.25 ], [ sword.name, sword.to_hit, sword.reach ]
    assert_equal({ kind: "sword", name: "Sword", to_hit: 0.15, reach: 0.25, price: 800 }, sword.as_wire)
    assert_nil Weapons.get("banana")
    assert Weapons::ALL.values.all? { it.rarity.positive? && it.reach >= 0 }
  end

  test "containers hold weapons: never in small ones, sometimes in barrels and chests, always on racks" do
    odds = ->(kind) { Array.new(4000) { Weapons.find(kind, rng: Random.new(it), owned: [], available: %w[ sword spear ]) }.count(&:itself).fdiv(4000) }
    assert_equal 0, odds.("small")
    assert_in_delta 0.05, odds.("barrel"), 0.015
    assert_in_delta 0.2, odds.("chest"), 0.03
    assert_in_delta 0.5, odds.("big_chest"), 0.03
    assert_equal 1, odds.("rack")
  end

  test "you only find weapons you don't have, weighted by rarity" do
    assert_equal "spear", Weapons.find("rack", rng: Fixed.new(0.0, 0.99), owned: %w[ sword ], available: %w[ sword spear ])
    assert_nil Weapons.find("rack", rng: Fixed.new(0.0, 0.5), owned: %w[ sword spear ], available: %w[ sword spear ])
    assert_nil Weapons.find("rack", rng: Fixed.new(0.0, 0.5), owned: [], available: [])

    found = Array.new(3000) { Weapons.find("rack", rng: Random.new(it), owned: [], available: %w[ dagger wand ]) }
    assert_in_delta 30.0 / 34, found.count("dagger").fdiv(found.size), 0.03, "daggers are common, wands rare"
  end

  test "prices: the cheapest costs about ten chests' worth of coins, and rarer weapons cost more" do
    chest = Framework::Treasure::CHEST.sum { |coins, weight| coins * weight } / Framework::Treasure::CHEST.values.sum.to_f
    cheapest = Framework::Weapons::ALL.values.map(&:price).min
    assert_in_delta 10, cheapest / chest, 1, "about ten average chests (#{chest} coins each)"
    assert_equal 400, Framework::Weapons.get("dagger").price
    assert_equal 800, Framework::Weapons.get("sword").price
    assert_equal 3000, Framework::Weapons.get("wand").price
    Framework::Weapons::ALL.values.each_cons(2) { |a, b| assert_operator a.price, :<=, b.price, "#{b.kind} is rarer than #{a.kind}" if b.rarity < a.rarity }
    assert Framework::Weapons::ALL.values.all? { (it.price % 50).zero? }
    assert_equal 800, Framework::Weapons.get("sword").as_wire[:price]
  end
end
