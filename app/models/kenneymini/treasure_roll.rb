module Kenneymini
  # When a name last rolled for treasure in a Kenney Mini container (see Framework::Containers).
  class TreasureRoll < ApplicationRecord
    belongs_to :map
  end
end
