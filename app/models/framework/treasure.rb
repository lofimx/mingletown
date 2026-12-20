module Framework
  # What a container holds when it's opened: always coins (one coin = one
  # rupee), with odds from The Legend of Zelda: A Link to the Past, read from
  # snesrev/zelda3 (an open-source port that reproduces the game's tables):
  #
  # - small (pots, sacks, baskets, small boxes): ALttP's "random" pot or bush
  #   gives a green rupee, a heart, a fairy or nothing, a quarter each
  #   (kSpawnSecretItems). Only the rupee is money: 25%, 1 coin.
  # - barrel (barrels, crates): ALttP's rupee prize pack drops half the time
  #   (kPrizeMasks), handing out its 8 slots in turn (kPrizeItems, ForcePrizeDrop):
  #   5, 1, 5, 20, 5, 1, 5, 5. The turn is kept per person.
  # - chest: always something. ALttP fills each chest by hand, with 20, 50,
  #   100 or 300 rupees (Ancilla_AddRupees); the weights are ours.
  # - big_chest: 50, 100 or 300; weights ours.
  # - rack (weapon racks): never coins; always a weapon (Weapons).
  #
  # Pure: the caller passes the random number source (anything with #rand) and
  # the person's turn, and gets back [coins, next turn].
  module Treasure
    KINDS = %w[ small barrel chest big_chest rack ].freeze
    BARREL_SLOTS = [ 5, 1, 5, 20, 5, 1, 5, 5 ].freeze
    CHEST = { 20 => 70, 50 => 20, 100 => 8, 300 => 2 }.freeze
    BIG_CHEST = { 50 => 60, 100 => 30, 300 => 10 }.freeze

    def self.roll(kind, rng:, turn: 0)
      case kind
      when "small" then [ rng.rand < 0.25 ? 1 : 0, turn ]
      when "barrel" then rng.rand < 0.5 ? [ BARREL_SLOTS[turn % BARREL_SLOTS.size], (turn + 1) % BARREL_SLOTS.size ] : [ 0, turn ]
      when "chest" then [ weighted(CHEST, rng), turn ]
      when "big_chest" then [ weighted(BIG_CHEST, rng), turn ]
      when "rack" then [ 0, turn ]
      else raise ArgumentError, "no treasure for #{kind.inspect}"
      end
    end

    def self.weighted(weights, rng)
      pick = rng.rand * weights.values.sum
      weights.each { |coins, weight| return coins if (pick -= weight) < 0 }
      weights.keys.last
    end
    private_class_method :weighted
  end
end
