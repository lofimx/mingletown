# Mingle Town's front door: the name form, or (logged in) where you'd land.
# The world list is at /worlds.
class HomeController < ApplicationController
  before_action :require_login, only: :worlds

  def index
    return unless current_username

    flash.keep # e.g. "Email confirmed" survives the hop
    redirect_to World.landing_for(current_username)
  end

  def worlds
    @worlds = World.all
  end
end
