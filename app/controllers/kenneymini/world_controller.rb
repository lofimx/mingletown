module Kenneymini
  # /kenneymini: sends you to the map you were last on (or Plaza).
  class WorldController < BaseController
    def show
      return redirect_to new_kenneymini_character_path unless player.character_chosen?

      redirect_to kenneymini_map_path(player.map || Map.default)
    end
  end
end
