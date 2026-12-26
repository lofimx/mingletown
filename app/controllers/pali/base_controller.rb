module Pali
  # The Pali world's pages (the speech lab has its own, Admin::BaseController).
  class BaseController < ApplicationController
    layout "pali"
    before_action :require_login
    helper_method :player, :space

    private

    def player = @player ||= Player.for(current_username)

    # The space in the URL (nested routes), live or deleted.
    def space = @space ||= Space.find_by!(slug: params[:space_slug] || params[:slug])

    def space_access = @space_access ||= space.access_for(current_username, presence_token: presence_token, session_passes: session[:pl_passes])

    def require_space_entry
      head :forbidden unless space_access.enter
    end

    # A quest step done here, for the page; where that leaves them goes to all the player's tabs, on their own stream.
    def news(outcome)
      return unless outcome

      Journal.tell(player)
      Journal.new(player, player.map).told(outcome)
    end

    def require_character
      redirect_to new_pali_character_path(back: request.fullpath) unless player.character_chosen?
    end
  end
end
