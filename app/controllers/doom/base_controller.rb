module Doom
  class BaseController < ApplicationController
    layout "doom"
    before_action :require_login
    helper_method :player, :space, :space_access, :moderator?, :world_moderator?, :moderator_label

    private

    def player = @player ||= Player.for(current_username)

    # The space in the URL (nested routes), live or deleted.
    def space = @space ||= Space.find_by!(slug: params[:space_slug] || params[:slug])

    def space_access = @space_access ||= space.access_for(current_username, presence_token: presence_token, session_passes: session[:dm_passes])

    # Moderates the current space (as a Space moderator or World moderator).
    # Moderators must be logged in with the name's password (a claimed name).
    def moderator? = space_access.moderate

    def world_moderator? = Moderator.for?(current_user)

    # Which kind of moderator you are here, always said out loud: a Space
    # moderator's role comes from this space; a World moderator's from the world.
    def moderator_label
      if space.role_for(current_username, presence_token)&.moderator? then "Space moderator"
      elsif world_moderator? then "World moderator"
      end
    end

    # Sends anyone who can't enter the space to its front door (password form,
    # members-only notice, or "closed").
    def require_space_entry
      return if space_access.enter

      remember_destination # back here once the password's given
      redirect_to doom_space_path(space)
    end

    # Hidden from everyone else, so moderation pages aren't advertised.
    def require_space_moderator
      head :not_found unless moderator?
    end

    # A name without a character is given one at random rather than sent to
    # the picker first; they can change it from the menu.
    def ensure_character = player.choose_random_character!
  end
end
