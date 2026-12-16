module Kenneymini
  # A map: the world view (HTML) or its data (JSON).
  #
  # Arriving through a portal passes ?from=<source slug>; the arrival point
  # comes from that source map's portal, never from the client.
  class MapsController < BaseController
    def show
      @map = Map.find_by!(slug: params[:slug])
      if @map.deleted?
        return redirect_to kenneymini_map_path(Map.default), alert: "#{@map.name} has been closed." if request.format.html?
        return head :not_found
      end

      respond_to do |format|
        format.json { render json: { id: @map.id, slug: @map.slug, name: @map.name, video_mode: @map.video_mode, map_data: @map.player_map_data } }
        format.html { enter_map }
      end
    end

    private

    def enter_map
      return redirect_to new_kenneymini_character_path unless player.character_chosen?

      if @map.full_for?(current_username)
        fallback = Map.default
        return redirect_to kenneymini_map_path(fallback == @map ? Map.live.where.not(id: @map.id).first! : fallback),
                           alert: "#{@map.name} is full (#{@map.capacity} people). Try again soon."
      end

      source = Map.find_by(slug: params[:from])
      player.enter(@map, at: source&.portal_to(@map)&.dig("arrive"))
      render "kenneymini/world/show"
    end
  end
end
