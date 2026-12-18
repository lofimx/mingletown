module Kenneymini
  # A map in a Kenney Mini space (see Framework::MapRecord). map_data: see MapBuilder.
  class Map < ApplicationRecord
    include Framework::MapRecord
  end
end
