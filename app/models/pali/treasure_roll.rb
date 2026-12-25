module Pali
  # When a name last rolled for treasure in a container (see Framework::Containers). Pali has no containers yet.
  class TreasureRoll < ApplicationRecord
    belongs_to :map
  end
end
