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
  # In the dream realm (era dream; plans/2026-12-25-insomnia-gallia.md) also:
  #   refuge: true           a village: out of hearts, you wake there, at its spawn
  #                          (or, if it has one, its wake: {x, z})
  #   refuge: "<slug>"       a wild place, whose refuge is that map
  #   a portal's needs       [item keys]: a gate, closed to whoever lacks one
  #   an object's spell      an item key: in the way until that spell is cast by it
  #   an object's monster    a Pali::Monster id: its home cell
  #   an object's guard      {x, z}: in the way until the monster that lives there is beaten
  #   an object's note       a bell's: and a door's tune, [notes]: in the way until they're
  #                          rung in that order
  #   an object's awaits     {x, z}: not there until what's at that cell is done (a Pali::Deed)
  #   an object's ride       {to, arrive: {x, z}}: the underground train, and where it goes
  # and a bed anywhere may have a twin ({to, arrive}: Pali::Dreams).
  # Models are catalogue keys (Pali::Catalogue); rot is in quarter turns.
  class Map < ApplicationRecord
    include Framework::MapRecord

    def era = Era.fetch(map_data.fetch("era"))

    def region = Region.fetch(map_data.fetch("region", Region::DEFAULT))

    # What's spoken here, the first chosen unless the player picks the other.
    def languages = region.languages(era)

    # The map you wake on when you run out of hearts here (its slug), or nil: the last one reached.
    def refuge = map_data["refuge"] == true ? slug : map_data["refuge"].presence

    # Where you wake on this map, out of hearts elsewhere.
    def wake = map_data["wake"] || spawn

    # map_data as players see it, with what its gates need and what its monsters are.
    def player_map_data
      super.merge("portals" => visible_portals.map { |p| p["needs"] ? p.merge("needs" => p["needs"].map { Catalogue.item(it).as_wire }) : p },
                  "library" => Library.on(self),
                  "monsters" => monsters.map { { x: it["x"], z: it["z"], **Monster.fetch(it["monster"]).as_wire } })
    end

    def monsters = map_data.fetch("objects", []).select { it["monster"] }

    def monster_at(x, z) = monsters.find { it["x"] == x && it["z"] == z }&.then { Monster.fetch(it["monster"]) }

    # What's in the way until the monster at +x+, +z+ is beaten.
    def guarded_by(x, z) = map_data.fetch("objects", []).select { it["guard"] == { "x" => x, "z" => z } }

    # What opens to the last of +notes+ rung, or nil.
    def opened_by(notes) = map_data.fetch("objects", []).find { it["tune"] && notes.last(it["tune"].size) == it["tune"] }

    # The object at +x+, +z+ that waits for a deed, or nil.
    def awaiting_at(x, z) = map_data.fetch("objects", []).find { it["x"] == x && it["z"] == z && it["awaits"] }

    # The bed at +x+, +z+.
    def bed_at(x, z) = map_data.fetch("objects", []).find { it["x"] == x && it["z"] == z && Catalogue.model(it["model"])&.use == "sleep" }

    # Where the train at +x+, +z+ goes ({"to", "arrive"}), or nil.
    def coaster_at(x, z) = map_data.fetch("objects", []).find { it["x"] == x && it["z"] == z && it["ride"] }&.fetch("ride")

    def beds? = map_data.fetch("objects", []).any? { Catalogue.model(it["model"])&.use == "sleep" }

    # Whether +player+ may walk through the portal to +target+: nothing it needs is missing.
    def opens?(target, player) = portal_to(target)&.then { player.carries_all?(it["needs"] || []) } || false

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
