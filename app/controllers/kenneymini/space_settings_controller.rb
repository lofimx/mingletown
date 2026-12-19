module Kenneymini
  # A space's settings: name, who can enter, its password, its moderators and
  # members, and deleting it. For its Space moderators and World moderators.
  class SpaceSettingsController < BaseController
    before_action :require_space_moderator

    def show
      SpaceRole.expire_stale!
    end

    def update
      attrs = params.fetch(:space, {}).permit(:name, :visibility, :access, :password, :combat_allowed)
      attrs.delete(:password) if attrs[:password].blank?
      was = space.slice(:visibility, :access, :password_version)
      if space.update(attrs)
        space.access_changed! if space.slice(:visibility, :access, :password_version) != was
        redirect_to kenneymini_space_settings_path(space), notice: "Settings saved."
      else
        render :show, status: :unprocessable_content
      end
    end
  end
end
