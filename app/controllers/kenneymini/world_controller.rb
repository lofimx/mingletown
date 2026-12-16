module Kenneymini
  # /kenneymini: sends you to the map you were last on (or Plaza).
  class WorldController < BaseController
    def show
      return redirect_to new_kenneymini_character_path unless player.character_chosen?

      last = player.map unless player.map&.deleted?
      redirect_to kenneymini_map_path(last || Map.default)
    end
  end
end
