# Account settings. Setting a password *claims* the current name.
class SettingsController < ApplicationController
  before_action :require_login

  def show
    @back = safe_back_path(params[:back])
  end

  def update_password
    user = current_user || User.new(username: current_username.display)

    if current_user && !current_user.authenticate(params[:current_password].to_s)
      return redirect_to settings_path(back: safe_back_path(params[:back])), alert: "Current password is wrong."
    end

    if user.update(password: params[:password], password_confirmation: params[:password_confirmation])
      @current_user = user
      redirect_to settings_path(back: safe_back_path(params[:back])), notice: "Password saved. Only you can use the name #{user.username} now."
    else
      redirect_to settings_path(back: safe_back_path(params[:back])), alert: user.errors.full_messages.to_sentence
    end
  end
end
