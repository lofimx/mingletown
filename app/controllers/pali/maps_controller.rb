module Pali
  # A map in a space: the world view (HTML) or its data (JSON).
  #
  # Arriving through a portal, or by meditating (travel), passes
  # ?from=<source slug>; the arrival point comes from that source map's
  # portal, or the meditation place in reach of where the player stands on
  # it (in the same space), never from the client.
  #
  # Closed gates (portals whose needs aren't carried) stay closed here too, and the
  # dream realm can't be entered by its address: only by falling asleep (the
  # channel has already moved the player), or from one of its maps next to it.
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
      return redirect_to(pali_space_ride_path(space)) if player.map_id == @map.id && player.ride # it carries on

      source = space.maps.find_by(slug: params[:from])
      return redirect_to(pali_space_path(space), alert: "The way to #{@map.name} is closed.") unless open_to_player?(source)

      if @map.full_for?(current_username)
        fallback = @map.home? ? nil : space.home_map
        return redirect_to(fallback ? pali_space_map_path(space, fallback) : worlds_path, alert: "#{@map.name} is full (#{@map.capacity} people). Try again soon.")
      end

      visit(source)
      travel = source && !source.portal_to(@map) ? source.travel_to(@map, player) : nil
      @meditated = travel.present? # the page says you open your eyes here
      @slept = params[:sleep].presence_in(%w[ asleep awake fainted freed ]) # only words: how the page greets you
      player.enter(@map, at: player.map_id == @map.id && @slept ? nil : source&.portal_to(@map)&.dig("arrive") || travel&.dig("arrive"))
      return redirect_to(pali_space_map_path(space, player.map, sleep: "freed")) if player.map_id != @map.id

      @slept ||= "freed" if player.freed?
      @landed = params[:by].presence_in(%w[ zip slide pole ]) # and how you come in
    end

    # Crossing the drawbridge: into the castle they chose, if its door is open to them (Pali::Castle.doors), else their own.
    def visit(source)
      return unless source&.slug == Castle::GROUNDS && @map.castle?

      chosen = Castle.doors(player, source).find { it.username_key == params[:chez] } || player
      player.update!(host_key: (chosen.username_key unless chosen == player))
    end

    def open_to_player?(source)
      return true if player.map_id == @map.id
      return source.opens?(@map, player) && (player.map_id == source.id || !@map.era.dream?) if source&.portal_to(@map)

      !@map.era.dream?
    end
  end
end
