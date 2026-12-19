module Kenneymini
  # A Kenney Mini container's open state, shared by everyone on its map (see Framework::Containers).
  class OpenedContainer < ApplicationRecord
    belongs_to :map
  end
end
