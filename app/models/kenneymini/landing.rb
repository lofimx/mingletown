module Kenneymini
  # Where a name lands after logging in (World#landing): a name that has never
  # been on a Kenney Mini map starts in the town's Welcome room; anyone else
  # goes back to the space of the map they were last on (its front door
  # resumes that map, or says why it can't). Nil if neither exists.
  module Landing
    WELCOME = "welcome"

    def self.path_for(username)
      routes = Rails.application.routes.url_helpers
      last = Player.find_by(username_key: username.key)&.map
      return routes.kenneymini_space_path(last.space) if last && !last.deleted?

      town = Space.find_by(town: true)
      welcome = town&.maps&.live&.find_by(slug: WELCOME)
      routes.kenneymini_space_map_path(town, welcome) if welcome
    end
  end
end
