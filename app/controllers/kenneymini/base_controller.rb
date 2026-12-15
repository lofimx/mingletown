module Kenneymini
  class BaseController < ApplicationController
    layout "kenneymini"
    before_action :require_login
    helper_method :player

    private

    def player = @player ||= Player.for(current_username)
  end
end
