module Pali
  # A map in a Pali space (see Framework::MapRecord). map_data (checked by
  # MapValidator; parsed by the client's pali/core/MapData):
  #   { version, era, place: {text, lang}, width, height, spawn: {x, z},
  #     ground:  [{model, x, z, rot}],               # one per cell
  #     objects: [{model, x, z, rot, blocks, sign}], # stacked on cells
  #     portals: [{x, z, to, label, arrive: {x, z}}] }
  # An object may carry "npc" (a persona), "item" (what taking it gives) or "travel" ({to, label, arrive}: a place to meditate that opens
  # your eyes on another map).
  # era is "ancient" or "modern" (Pali::Era); place is the place's own name
  # in canonical text and its language, shown in the player's script.
  # Models are catalogue keys (Pali::Catalogue); rot is in quarter turns.
  class Map < ApplicationRecord
    include Framework::MapRecord

    def era = Era.fetch(map_data.fetch("era"))

    # Where meditating here can take you: [{to, label}], one per map.
    def travels = map_data.fetch("objects", []).filter_map { it["travel"]&.slice("to", "label") }.uniq { it["to"] }

    # The travel (by meditating) from where +player+ stands on this map to
    # +target+: {to, label, arrive}, from the nearest meditation place in their reach.
    def travel_to(target, player)
      return nil unless player.map_id == id && player.x

      at = { "x" => player.x, "z" => player.z }
      spots = map_data.fetch("objects", []).select { it.dig("travel", "to") == target.slug && Framework::Reach.within?(at, it["x"], it["z"]) }
      spots.min_by { (it["x"] - player.x).abs + (it["z"] - player.z).abs }&.fetch("travel") # the one you're in, if you're in one
    end
  end
end
