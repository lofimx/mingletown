# Account settings. Setting a password *claims* the current name.
class SettingsController < ApplicationController
  before_action :require_login
  rate_limit to: RateLimits::PASSWORD_PER_IP, within: RateLimits::WINDOW, only: [ :update_password, :update_email ],
             store: RateLimits, with: :too_many_attempts
  rate_limit to: RateLimits::EMAIL_PER_IP, within: RateLimits::WINDOW, only: :resend_verification, name: "email",
             store: RateLimits, with: :too_many_attempts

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

  # The optional email for password resets (claimed names only; needs the current password).
  def update_email
    back = safe_back_path(params[:back])
    return redirect_to settings_path(back: back), alert: "Set a password first." unless current_user
    return redirect_to settings_path(back: back), alert: "Current password is wrong." unless current_user.authenticate(params[:current_password].to_s)

    if current_user.update(email: params[:email])
      AccountMailer.verify_email(current_user).deliver_later if current_user.email
      notice = current_user.email ? "We've sent a link to #{current_user.email}. Open it to confirm the address." : "Email removed."
      redirect_to settings_path(back: back), notice: notice
    else
      redirect_to settings_path(back: back), alert: current_user.errors.full_messages.to_sentence
    end
  end

  def resend_verification
    if current_user&.email && !current_user.email_verified?
      AccountMailer.verify_email(current_user).deliver_later
      flash[:notice] = "We've sent the link again to #{current_user.email}."
    end
    redirect_to settings_path(back: safe_back_path(params[:back]))
  end
end
