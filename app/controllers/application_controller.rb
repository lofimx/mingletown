class ApplicationController < ActionController::Base
  # Only allow modern browsers supporting webp images, web push, badges, import maps, CSS nesting, and CSS :has.
  allow_browser versions: :modern

  helper_method :current_username, :current_user

  private

  # The name this browser session is using. The session cookie expires with the
  # browser session; there is no permanent login cookie.
  def current_username
    @current_username ||= Username.new(session[:username]) if session[:username].present?
  end

  # The claimed (password-protected) User for the current name, if any.
  def current_user
    return @current_user if defined?(@current_user)

    @current_user = current_username && User.claimed(current_username)
  end

  def presence_token
    session[:presence_token] ||= SecureRandom.hex(16)
  end

  def require_login
    redirect_to root_path, alert: "Pick a name first." unless current_username
  end
end
