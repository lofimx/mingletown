module Framework
  # The random number source for treasure and hits. A seam for tests, which
  # set +rng+ to something predictable (anything with #rand) and reset it after.
  module Dice
    mattr_accessor :rng, default: Random.new

    def self.reset! = self.rng = Random.new
  end
end
