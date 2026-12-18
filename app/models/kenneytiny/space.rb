module Kenneytiny
  # A place inside Kenney Tiny with its own maps, chat and moderators (see
  # Framework::SpaceRecord). The world's own space ("town") holds Town Square and the Dungeon.
  class Space < ApplicationRecord
    include Framework::SpaceRecord
  end
end
