module Kenneymini
  # Adding and removing a space's moderators and members.
  class SpaceRolesController < BaseController
    before_action :require_space_moderator

    def create
      name = params[:name].to_s.strip
      error = space.grant(name, params[:role].to_s)
      return redirect_to kenneymini_space_settings_path(space), alert: error if error

      role = space.roles.find_by(username_key: Username.key_for(name))
      redirect_to kenneymini_space_settings_path(space), notice: "#{role.username} is now a #{role_label(role)}."
    end

    def destroy
      entry = space.roles.find_by(username_key: params[:key])
      error = space.revoke(params[:key])
      return redirect_to kenneymini_space_settings_path(space), alert: error if error

      space.access_changed!
      redirect_to kenneymini_space_settings_path(space), notice: "#{entry.username} was removed."
    end

    private

    def role_label(role) = role.moderator? ? "Space moderator" : "member"
  end
end
