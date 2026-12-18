# "Create a space": choose a world first, then that world's own form.
class SpacesController < ApplicationController
  before_action :require_login

  def new
    @worlds = World.all.select(&:new_space_path)
    world = World.find(params[:world]) || (@worlds.first if @worlds.one?)
    redirect_to world.new_space_path if world&.new_space_path
  end
end
