module Pali
  # A map in a Pali space (see Framework::MapRecord). map_data (checked by
  # MapValidator; parsed by the client's pali/core/MapData):
  #   { version, era, region, place: {text, lang, reading}, width, height, spawn: {x, z},
  #     ground:  [{model, x, z, rot}],               # one per cell
  #     objects: [{model, x, z, rot, blocks, sign}], # stacked on cells
  #     portals: [{x, z, to, label, arrive: {x, z}}] }
  # An object may carry "npc" (a persona), "item" (what taking it gives) or
  # "travel": a place to meditate that opens your eyes on another map, as a
  # list of {to, label, flag, arrive} (Pali::Travel reads it). flag is the
  # region you'd go to, for journeys between countries; none for time travel.
  # era is "ancient" or "modern" (Pali::Era), and region where in the world
  # (Pali::Region; "india" where it's left out): together they decide which
  # languages are spoken. place is the place's own name in canonical text and
  # its language (with its kana reading, in Japanese), shown in the player's
  # script.
  # Models are catalogue keys (Pali::Catalogue); rot is in quarter turns.
  class Map < ApplicationRecord
    include Framework::MapRecord

    def era = Era.fetch(map_data.fetch("era"))

    def region = Region.fetch(map_data.fetch("region", Region::DEFAULT))

    # What's spoken here, the first chosen unless the player picks the other.
    def languages = region.languages(era)

    # When (and abroad, where) it is, for the HUD: "Québec, today".
    def setting = [ (region.name unless region.key == Region::DEFAULT), era.period ].compact.join(", ")

    # Where meditating here can take you: [{to, label, flag}], one per map.
    def travels = map_data.fetch("objects", []).flat_map { Travel.offered(it) }.uniq { it["to"] }

    # The travel (by meditating) from where +player+ stands on this map to
    # +target+: {to, label, flag, arrive}, from the nearest meditation place in their reach.
    def travel_to(target, player)
      return nil unless player.map_id == id && player.x

      at = { "x" => player.x, "z" => player.z }
      spots = map_data.fetch("objects", []).select { Travel.to(it, target.slug) && Framework::Reach.within?(at, it["x"], it["z"]) }
      nearest = spots.min_by { (it["x"] - player.x).abs + (it["z"] - player.z).abs } or return nil # the one you're in, if you're in one
      Travel.to(nearest, target.slug)
    end
  end
end
