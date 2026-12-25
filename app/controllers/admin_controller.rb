# Site admins' front page: each world's admin pages.
class AdminController < ApplicationController
  before_action :require_login
  before_action :require_admin

  def show
    @worlds = World.all.select(&:admin_path)
  end
end
