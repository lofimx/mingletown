# Mingle Town's front door: loading screen, then login or the world picker.
class HomeController < ApplicationController
  def index
    @worlds = World.all
  end
end
