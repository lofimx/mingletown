module Kenneymini
  # Kenney Mini's front door (the Spaces page), creating spaces, and entering
  # one: straight to your last map there (or its home map), or its password
  # form or members-only notice.
  class SpacesController < BaseController
    before_action :require_claimed, only: [ :new, :create ]
    before_action :require_space_moderator, only: [ :destroy, :restore ]
    rate_limit to: RateLimits::PASSWORD_PER_IP, within: RateLimits::WINDOW, only: :pass,
               store: RateLimits, with: :too_many_attempts

    def index
      SpaceRole.expire_stale!
      @town = Space.town
      roles = SpaceRole.where(username_key: current_username.key).includes(:space).select { it.live_for?(presence_token) }
      @yours = roles.reject { it.space.town? }.sort_by { it.space.name.downcase }
      @yours.reject! { it.space.deleted? && !it.moderator? }
      @listed = Space.listed.where.not(id: @yours.map(&:space_id)).order(:name)
      @online = Presence.fresh.where(world: WORLD).where("location LIKE 'map:%'")
        .group(:location).count.transform_keys { it.delete_prefix("map:").to_i }
      @map_spaces = Map.where(id: @online.keys).pluck(:id, :space_id).to_h
    end

    def new
      @space = Space.new(visibility: "public", access: "members")
      @template = "office"
    end

    def create
      @template = params.dig(:space, :template).to_s
      @space = SpaceBuilder.create(creator: current_user, template: @template, **space_params.to_h.symbolize_keys)
      if @space.persisted?
        redirect_to kenneymini_space_path(@space), notice: "#{@space.name} created. You're its moderator."
      else
        render :new, status: :unprocessable_content
      end
    end

    def show
      return redirect_to kenneymini_root_path, alert: "#{space.name} has been closed." if space.deleted?
      return render :gate, status: :forbidden unless space_access.enter
      return if require_character

      last = player.map if player.map&.space_id == space.id && !player.map.deleted?
      redirect_to kenneymini_space_map_path(space, last || space.home_map)
    end

    # The password form on a password-protected space's front door.
    def pass
      return redirect_to kenneymini_space_path(space) if space.deleted? || !space.password_protected?

      if space.admit_with_password(current_username, params[:password])
        (session[:km_passes] ||= {})[space.id.to_s] = space.password_version unless current_user
        redirect_to take_destination(kenneymini_space_path(space), within: "#{kenneymini_space_path(space)}/")
      else
        @space_access = nil
        flash.now[:alert] = "That password isn't right."
        render :gate, status: :unprocessable_content
      end
    end

    def destroy
      space.soft_delete!
      space.access_changed!
      redirect_to kenneymini_root_path, notice: "#{space.name} deleted. Its moderators can restore it from the Spaces page."
    rescue ActiveRecord::RecordNotDestroyed => e
      redirect_to kenneymini_space_settings_path(space), alert: e.message
    end

    def restore
      space.restore!
      redirect_to kenneymini_root_path, notice: "#{space.name} restored."
    end

    # /kenneymini/maps/<slug>, from before Spaces: the town's maps.
    def legacy_map
      redirect_to kenneymini_space_map_path(Space.town, params[:slug], params.permit(:from).to_h)
    end

    private

    def space_params = params.fetch(:space, {}).permit(:name, :slug, :visibility, :access, :password)

    def require_claimed
      redirect_to kenneymini_root_path, alert: "Set a password for your name in Account settings first, so nobody else can use it to run your space." unless current_user
    end
  end
end
