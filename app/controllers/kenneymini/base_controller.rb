module Kenneymini
  class BaseController < ApplicationController
    layout "kenneymini"
    before_action :require_login
    helper_method :player, :moderator?

    private

    # Moderators must be logged in with the name's password (a claimed name).
    def moderator? = Moderator.for?(current_user)

    def player = @player ||= Player.for(current_username)
  end
end
