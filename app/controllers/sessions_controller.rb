class SessionsController < ApplicationController
  # Password guessing: per address, and per name (from any address).
  rate_limit to: RateLimits::LOGIN_PER_IP, within: RateLimits::WINDOW, only: :create,
             store: RateLimits, with: :too_many_attempts
  rate_limit to: RateLimits::LOGIN_PER_NAME, within: RateLimits::NAME_WINDOW, only: :create, name: "name",
             by: -> { Username.key_for(params[:username]) }, store: RateLimits, with: :too_many_attempts

  def create
    username = Username.new(params[:username])
    claimed_user = User.claimed(username)
    outcome = NameClaim.check(
      username: username,
      password: params[:password],
      claimed_user: claimed_user,
      online_elsewhere: Presence.held_by_other?(username, presence_token)
    )

    if outcome == :ok && Presence.claim(username, token: presence_token, force: claimed_user.present?)
      session[:username] = (claimed_user&.username || username.display)
      Rails.logger.info "[Session] #{session[:username]} logged in"
      redirect_to take_destination(World.landing_for(Username.new(session[:username])))
    else
      outcome = :name_in_use if outcome == :ok
      # Back to the form with the name filled in, and its password box shown if it's claimed.
      flash[:login_name] = username.display.first(20) unless outcome == :invalid
      flash[:login_claimed] = claimed_user.present?
      redirect_to root_path, alert: NameClaim.message(outcome)
    end
  end

  def destroy
    Presence.release(current_username, presence_token) if current_username
    World.session_ended(presence_token)
    Rails.logger.info "[Session] #{session[:username]} logged out"
    reset_session
    redirect_to root_path
  end
end
