module Doom
  # When a name last rolled for treasure in a Doom container (see Framework::Containers).
  class TreasureRoll < ApplicationRecord
    belongs_to :map
  end
end
