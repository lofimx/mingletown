module Kenneymini
  class WorldController < BaseController
    def show
      return redirect_to new_kenneymini_character_path unless player.character_chosen?

      @map = Map.default
      player.enter(@map)
    end
  end
end
