module Kenneymini
  # A map in a space: the world view (HTML) or its data (JSON).
  #
  # Arriving through a portal passes ?from=<source slug>; the arrival point
  # comes from that source map's portal (in the same space), never from the client.
  class MapsController < BaseController
    before_action :require_space_entry

    def show
      @map = space.maps.find_by!(slug: params[:slug])
      if @map.deleted?
        return redirect_to kenneymini_space_map_path(space, space.home_map), alert: "#{@map.name} has been closed." if request.format.html?
        return head :not_found
      end

      respond_to do |format|
        format.json { render json: { id: @map.id, slug: @map.slug, name: @map.name, video_mode: @map.video_mode, map_data: @map.player_map_data } }
        format.html { enter_map }
      end
    end

    private

    def enter_map
      ensure_character

      if @map.full_for?(current_username)
        fallback = space.home_map unless @map.home?
        fallback ||= space.maps.live.where.not(id: @map.id).order(:id).first
        message = "#{@map.name} is full (#{@map.capacity} people). Try again soon."
        return redirect_to(fallback ? kenneymini_space_map_path(space, fallback) : kenneymini_root_path, alert: message)
      end

      source = space.maps.find_by(slug: params[:from])
      player.enter(@map, at: source&.portal_to(@map)&.dig("arrive"))
      flash.now[:notice] = "There was no way out of where you were, so you're back at the start." if player.freed?
      render "kenneymini/world/show"
    end
  end
end
