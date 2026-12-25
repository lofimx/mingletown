module Pali
  # A container's open state, shared by everyone on its map (see Framework::Containers). Pali has no containers yet.
  class OpenedContainer < ApplicationRecord
    belongs_to :map
  end
end
