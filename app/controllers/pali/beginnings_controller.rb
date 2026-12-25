module Pali
  # "Where would you like to begin?": asked on a first visit, after the
  # character, and again from the menu ("Begin somewhere else"). Choosing a
  # country puts the player at its beginning (Pali::Beginning).
  class BeginningsController < BaseController
    before_action :require_space_entry
    before_action :require_character

    def show
      @beginnings = Beginning.open_in(space)
      @back = safe_back_path(params[:back])
    end

    def create
      beginning = Beginning.in(params[:region])
      map = beginning && space.maps.live.find_by(slug: beginning.map_slug)
      return redirect_to(pali_space_beginning_path(space), alert: "Pick one of the countries.") unless map

      player.enter(map, at: map.spawn) unless map.full_for?(current_username)
      redirect_to pali_space_map_path(space, map)
    end
  end
end
