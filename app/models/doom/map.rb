module Doom
  # A map in a Doom space (see Framework::MapRecord): one map (+lump+) of one
  # of the space's WADs. map_data (made by MapSummary from the WAD, then
  # MapSettings from its settings page) is what the framework needs, in cells:
  #   { version, wad_id, lump, width, height, origin: {x, y},
  #     spawn: {x, z, facing},
  #     objects: [{thing, type, x, z, sign}],   # things Mingle Town can use (Things)
  #     exits: [{line, x, z, arrive: {x, z}}],  # the map's exit lines
  #     portals: [{line, x, z, to, label, arrive: {x, z}}] }  # exits that lead somewhere
  # The client draws the map itself from the WAD.
  class Map < ApplicationRecord
    include Framework::MapRecord

    def wad = space.wads.find_by(id: map_data["wad_id"])

    # Points this map at +lump+ in +wad+, keeping the words on its signs and
    # where its exits lead where the things and lines are the same. Raises
    # MapSummary::Invalid (or Level::Invalid) if the map can't be used.
    def show_wad(wad, lump)
      self.map_data = MapSummary.call(wad.level(lump), wad_id: wad.id, lump: lump, previous: map_data || {})
    end
  end
end
