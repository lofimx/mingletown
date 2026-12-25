module Pali
  # Pali's front door: its one space for now, straight to your last map
  # there (or the Village).
  class SpacesController < BaseController
    def index = redirect_to(pali_space_path(Space.town))

    def show
      return head :not_found if space.deleted?
      return head :forbidden unless space_access.enter
      return if require_character

      last = player.map if player.map&.space_id == space.id && !player.map.deleted?
      redirect_to pali_space_map_path(space, last || space.home_map)
    end
  end
end
