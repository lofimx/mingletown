module Kenneymini
  # Who is on a map right now: online names (Mingle Town presence) joined to
  # their Kenney Mini profiles.
  module Roster
    def self.for(map)
      keys = Presence.online_keys(world: WORLD, location: map.location)
      Player.where(username_key: keys).order(:username).map(&:as_wire)
    end
  end
end
