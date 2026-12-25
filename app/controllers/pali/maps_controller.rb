module Pali
  # A map in a space: the world view (HTML) or its data (JSON).
  #
  # Arriving through a portal, or by meditating (travel), passes
  # ?from=<source slug>; the arrival point comes from that source map's
  # portal, or the meditation place in reach of where the player stands on
  # it (in the same space), never from the client.
  class MapsController < BaseController
    before_action :require_space_entry

    def show
      @map = space.maps.find_by!(slug: params[:slug])
      if @map.deleted?
        return redirect_to pali_space_map_path(space, space.home_map), alert: "#{@map.name} has been closed." if request.format.html?
        return head :not_found
      end

      respond_to do |format|
        format.json { render json: { id: @map.id, slug: @map.slug, name: @map.name, video_mode: @map.video_mode, map_data: @map.player_map_data } }
        format.html { enter_map }
      end
    end

    private

    def enter_map
      return if require_character

      if @map.full_for?(current_username)
        fallback = @map.home? ? nil : space.home_map
        return redirect_to(fallback ? pali_space_map_path(space, fallback) : worlds_path, alert: "#{@map.name} is full (#{@map.capacity} people). Try again soon.")
      end

      source = space.maps.find_by(slug: params[:from])
      travel = source && !source.portal_to(@map) ? source.travel_to(@map, player) : nil
      @meditated = travel.present? # the page says you open your eyes here
      player.enter(@map, at: source&.portal_to(@map)&.dig("arrive") || travel&.dig("arrive"))
    end
  end
end
