module Kenneytiny
  # A map in a Kenney Tiny space (see Framework::MapRecord). map_data (checked
  # by MapValidator; built by MapBuilder; parsed by the client's TileMap):
  #   { version, width, height, spawn: {x, z},
  #     ground:  [{tile, x, z}],                        # one per cell
  #     objects: [{tile, x, z, blocks, layer}],         # over the ground; layer: flat, standing or overhead
  #     portals: [{x, z, to, label, arrive: {x, z}}] }  # to = target map slug
  # x is the column and z the row (south is +z), as in Kenney Mini. Flat
  # objects are drawn under people, standing ones in depth order with them
  # (back to front by row), overhead ones over them (Catalogue::LAYERS); a
  # missing layer means standing.
  class Map < ApplicationRecord
    include Framework::MapRecord
  end
end
