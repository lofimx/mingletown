class SessionsController < ApplicationController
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
      redirect_to root_path
    else
      outcome = :name_in_use if outcome == :ok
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
