module Kenneymini
  module Editor
    # Create, edit, soft-delete and restore a space's maps.
    #
    # Saving (JSON PATCH from the editor) validates map_data, uses optimistic
    # locking (409 when someone else saved first, unless overwrite: true), and
    # tells anyone on the map to reload. Deleting is always soft.
    class MapsController < BaseController
      DEFAULT_FLOOR = { "pack" => "skate", "model" => "floor-concrete" }.freeze

      before_action :find_map, only: [ :edit, :update, :destroy ]

      def index
        @maps = space.maps.live.order(:name)
        @deleted = space.maps.deleted.order(deleted_at: :desc)
      end

      def new
        return maps_full if space.maps_full?

        @map = space.maps.new(video_mode: "explicit")
        @width, @height = 16, 12
      end

      def create
        return maps_full if space.maps_full?

        @width, @height = params[:width].to_i, params[:height].to_i
        @map = space.maps.new(map_params.merge(slug: params.dig(:map, :slug).to_s.strip.downcase))
        unless MapValidator::SIZE.cover?(@width) && MapValidator::SIZE.cover?(@height)
          @map.errors.add(:base, "Width and height must be between #{MapValidator::SIZE.first} and #{MapValidator::SIZE.last}.")
          return render :new, status: :unprocessable_content
        end

        @map.map_data = empty_map(@width, @height)
        if @map.save
          redirect_to edit_kenneymini_space_editor_map_path(space, @map), notice: "#{@map.name} created."
        else
          render :new, status: :unprocessable_content
        end
      end

      def edit
        content_for_editor
      end

      def update
        data = params[:map_data]
        result = MapValidator.call(data.respond_to?(:to_unsafe_h) ? data.to_unsafe_h : data, destinations: destinations)
        return render json: { errors: result.errors }, status: :unprocessable_content unless result.ok?

        overwrite = ActiveModel::Type::Boolean.new.cast(params[:overwrite])
        raise ActiveRecord::StaleObjectError.new(@map, "update") if !overwrite && params[:lock_version].to_i != @map.lock_version

        # Optimistic locking (lock_version) also catches two saves racing past the check above.
        @map.assign_attributes(map_params.merge(map_data: result.map_data))
        if @map.save
          ActionCable.server.broadcast(@map.stream, { type: "map_updated" })
          render json: { lock_version: @map.lock_version, map_data: @map.map_data, name: @map.name }
        else
          render json: { errors: @map.errors.full_messages }, status: :unprocessable_content
        end
      rescue ActiveRecord::StaleObjectError
        render json: { errors: [ "Someone else saved this map since you opened it." ], lock_version: @map.reload.lock_version }, status: :conflict
      end

      def destroy
        @map.soft_delete!
        ActionCable.server.broadcast(@map.stream, { type: "map_deleted", to: space.home_map.slug })
        redirect_to kenneymini_space_editor_root_path(space), notice: "#{@map.name} deleted. You can restore it from Deleted maps."
      rescue ActiveRecord::RecordNotDestroyed => e
        redirect_to kenneymini_space_editor_root_path(space), alert: e.message
      end

      def restore
        return maps_full if space.maps_full?

        map = space.maps.deleted.find_by!(slug: params[:slug])
        map.restore!
        redirect_to kenneymini_space_editor_root_path(space), notice: "#{map.name} restored."
      end

      private

      def find_map = @map = space.maps.live.find_by!(slug: params[:slug])

      def maps_full
        redirect_to kenneymini_space_editor_root_path(space), alert: "#{space.name} already has #{Space::MAX_MAPS} maps. Delete one to make another."
      end

      def map_params
        p = params.fetch(:map, {}).permit(:name, :video_mode, :capacity)
        p[:capacity] = p[:capacity].presence if p.key?(:capacity)
        p
      end

      # Live maps in this space a portal may lead to (not this one), with their sizes.
      def destinations
        space.maps.live.where.not(id: @map.id).to_h { [ it.slug, it.map_data.slice("width", "height") ] }
      end

      def empty_map(width, height)
        ground = (0...width).flat_map { |x| (0...height).map { |z| DEFAULT_FLOOR.merge("x" => x, "z" => z, "rot" => 0) } }
        { "version" => 1, "width" => width, "height" => height, "spawn" => { "x" => width / 2, "z" => height / 2 },
          "ground" => ground, "objects" => [], "portals" => [] }
      end

      def content_for_editor
        @editor = {
          map: { slug: @map.slug, name: @map.name, video_mode: @map.video_mode, capacity: @map.capacity, map_data: @map.map_data },
          lock_version: @map.lock_version,
          destinations: space.maps.live.where.not(id: @map.id).order(:name).map { { slug: it.slug, name: it.name, width: it.map_data["width"], height: it.map_data["height"] } },
          catalogue: Catalogue.as_json,
          video_modes: Map::VIDEO_MODES,
          urls: { save: kenneymini_space_editor_map_path(space, @map), world: kenneymini_space_map_path(space, @map), maps: kenneymini_space_editor_root_path(space), assets: "/kenneymini/assets" }
        }
      end
    end
  end
end
