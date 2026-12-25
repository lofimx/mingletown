module Pali
  # A place inside Pali with its own maps and chat (see
  # Framework::SpaceRecord). For now there's only the seed space (town:
  # true), "Pali", which holds every map, in both eras.
  class Space < ApplicationRecord
    include Framework::SpaceRecord
  end
end
