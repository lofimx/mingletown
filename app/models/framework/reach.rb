module Framework
  # What a player can use from where they stand (pure): things on their own
  # cell or the four next to it, by their stored position ({"x", "z"}, cell
  # units). The client's ActionTarget.inReach applies the same rule.
  module Reach
    def self.within?(position, x, z)
      px = position["x"]
      pz = position["z"]
      return false if px.nil? || pz.nil?

      (px.round - x).abs + (pz.round - z).abs <= 1
    end
  end
end
