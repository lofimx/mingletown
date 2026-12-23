module Framework
  # What a player can use from where they stand (pure): things on their own
  # cell or the four next to it, by their stored position ({"x", "z"}, cell
  # units). People at counters (a shopkeeper, a receptionist: shop and npc)
  # also reach two cells in a straight line, across the counter. The
  # client's ActionTarget.inReach applies the same rule.
  module Reach
    ACROSS = 2 # for kinds served across a counter
    COUNTERED = %w[ shop npc ].freeze

    def self.within?(position, x, z, kind: nil)
      px = position["x"]
      pz = position["z"]
      return false if px.nil? || pz.nil?

      dx = (px.round - x).abs
      dz = (pz.round - z).abs
      return true if dx + dz <= 1

      COUNTERED.include?(kind) && [ dx, dz ].min.zero? && dx + dz <= ACROSS
    end
  end
end
