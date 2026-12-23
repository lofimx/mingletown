module Doom
  module Manage
    # A space's maps: each is one map of one of its WADs, with its name, how
    # calls work there, how many may be in it, the words on its signs and
    # where its exits lead (MapSettings). Saving tells anyone on the map to
    # reload; deleting is always soft.
    class MapsController < BaseController
      before_action :find_map, only: [ :edit, :update, :destroy ]

      def index
        @maps = space.maps.live.order(:name)
        @deleted = space.maps.deleted.order(deleted_at: :desc)
        @wads = space.wads.with_attached_file.order(:created_at)
      end

      def new
        return maps_full if space.maps_full?

        @map = space.maps.new(video_mode: "proximity")
      end

      def create
        return maps_full if space.maps_full?

        @map = space.maps.new(map_params.merge(slug: params.dig(:map, :slug).to_s.strip.downcase))
        return render :new, status: :unprocessable_content unless show_chosen_wad

        if @map.save
          redirect_to edit_doom_space_manage_map_path(space, @map), notice: "#{@map.name} created. Give its signs words and its exits somewhere to go here."
        else
          render :new, status: :unprocessable_content
        end
      end

      def edit; end

      def update
        @map.assign_attributes(map_params)
        return render :edit, status: :unprocessable_content if wad_changed? && !show_chosen_wad

        result = MapSettings.call(@map.map_data, signs: settings_hash(:signs), portals: settings_hash(:portals), destinations: destinations)
        result.errors.each { @map.errors.add(:base, it) }
        return render :edit, status: :unprocessable_content unless result.ok?

        @map.map_data = result.map_data
        if @map.save
          ActionCable.server.broadcast(@map.stream, { type: "map_updated" })
          redirect_to edit_doom_space_manage_map_path(space, @map), notice: "#{@map.name} saved."
        else
          render :edit, status: :unprocessable_content
        end
      rescue ActiveRecord::StaleObjectError
        @map.errors.add(:base, "Someone else saved this map since you opened it. Check it and save again.")
        @map.reload
        render :edit, status: :conflict
      end

      def destroy
        @map.soft_delete!
        ActionCable.server.broadcast(@map.stream, { type: "map_deleted", to: space.home_map.slug })
        redirect_to doom_space_manage_root_path(space), notice: "#{@map.name} deleted. You can restore it from Deleted maps."
      rescue ActiveRecord::RecordNotDestroyed => e
        redirect_to doom_space_manage_root_path(space), alert: e.message
      end

      def restore
        return maps_full if space.maps_full?

        map = space.maps.deleted.find_by!(slug: params[:slug])
        map.restore!
        redirect_to doom_space_manage_root_path(space), notice: "#{map.name} restored."
      end

      private

      helper_method :destinations, :wad_choices

      def find_map = @map = space.maps.live.find_by!(slug: params[:slug])

      def maps_full
        redirect_to doom_space_manage_root_path(space), alert: "#{space.name} already has #{Space::MAX_MAPS} maps. Delete one to make another."
      end

      def map_params
        p = params.fetch(:map, {}).permit(:name, :video_mode, :capacity, :lock_version)
        p[:capacity] = p[:capacity].presence if p.key?(:capacity)
        p
      end

      # "<wad id>:<lump>", as the form's WAD and map choice sends it.
      def chosen = params.dig(:map, :source).to_s.split(":", 2)

      def wad_changed? = params.dig(:map, :source).present? && chosen != [ @map.map_data["wad_id"].to_s, @map.map_data["lump"] ]

      # Points the map at the chosen WAD's map, or says why it can't.
      def show_chosen_wad
        wad_id, lump = chosen
        wad = space.wads.find_by(id: wad_id)
        unless wad&.playable_maps&.include?(lump)
          @map.errors.add(:base, "Choose a map from one of #{space.name}'s WADs.")
          return false
        end

        @map.show_wad(wad, lump)
        true
      rescue MapSummary::Invalid, Level::Invalid => e
        @map.errors.add(:base, e.message)
        false
      end

      def settings_hash(key)
        raw = params[key]
        raw.respond_to?(:to_unsafe_h) ? raw.to_unsafe_h : {}
      end

      # The space's other live maps, where an exit may lead (arriving at their spawn).
      def destinations
        space.maps.live.where.not(id: @map.id).order(:name).to_h { [ it.slug, { "name" => it.name, "arrive" => it.spawn.slice("x", "z", "facing") } ] }
      end

      # [label, "<wad id>:<lump>"] for each map in each of the space's WADs.
      def wad_choices
        space.wads.order(:created_at).flat_map { |wad| wad.playable_maps.map { [ "#{wad.name}: #{it}", "#{wad.id}:#{it}" ] } }
      end
    end
  end
end
