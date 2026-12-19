module Kenneymini
  # Checks Kenney Mini map_data from the editor (see Framework::MapValidator):
  # floors and objects are catalogue models, turned in quarter turns.
  class MapValidator < Framework::MapValidator
    private

    def model_placement(p, what)
      cell = placement(p, what) or return nil
      rot = int(p.fetch("rot", 0), "#{what} rotation")
      return nil unless rot
      return error("A #{what} at #{cell['x']}, #{cell['z']} has an invalid rotation.") unless (0..3).cover?(rot)

      { "pack" => p["pack"].to_s, "model" => p["model"].to_s, **cell, "rot" => rot }
    end

    def floor(p)
      placed = model_placement(p, "floor tile") or return nil
      return error("#{placed['pack']}/#{placed['model']} isn't a floor tile.") unless Catalogue.floor?(placed["pack"], placed["model"])

      placed
    end

    def object(p)
      placed = model_placement(p, "object") or return nil
      entry = Catalogue.entry(placed["pack"], placed["model"])
      return error("#{placed['pack']}/#{placed['model']} isn't a placeable object.") unless entry && !entry.floor?

      with_sign(placed.merge("blocks" => p.key?("blocks") ? p["blocks"] == true : entry.blocks), p)
    end
  end
end
