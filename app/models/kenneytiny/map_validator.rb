module Kenneytiny
  # Checks Kenney Tiny map_data from the editor (see Framework::MapValidator).
  # Any tile on any Tiny sheet may be ground or an object. An object's
  # "blocks" and "layer" (flat, standing or overhead: how it's drawn with
  # people) default to the catalogue's when it doesn't say.
  class MapValidator < Framework::MapValidator
    private

    def tile_placement(p, what)
      cell = placement(p, what) or return nil
      tile = p["tile"].to_s
      return error("The #{what} at #{cell['x']}, #{cell['z']} has an unknown tile.") unless Tile.valid?(tile)

      { "tile" => tile, **cell }
    end

    def floor(p) = tile_placement(p, "ground tile")

    def object(p)
      placed = tile_placement(p, "object") or return nil
      layer = p["layer"]
      return error("The object at #{placed['x']}, #{placed['z']} has an unknown layer.") if layer && !Catalogue::LAYERS.include?(layer)

      with_sign(placed.merge("blocks" => p.key?("blocks") ? p["blocks"] == true : Catalogue.blocks?(placed["tile"]),
                             "layer" => layer || Catalogue.layer(placed["tile"])), p)
    end
  end
end
