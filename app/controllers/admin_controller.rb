# Site admins' front page: each world's admin pages.
class AdminController < ApplicationController
  before_action :require_login
  before_action { head :not_found unless current_user&.admin? }

  def show
    @worlds = World.all.select(&:admin_path)
  end
end
