module Kenneymini
  # A place inside Kenney Mini with its own maps, chat and moderators (see
  # Framework::SpaceRecord). The world's own space ("town") holds Plaza and Meeting Room.
  class Space < ApplicationRecord
    include Framework::SpaceRecord
  end
end
