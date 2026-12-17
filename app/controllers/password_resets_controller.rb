# "Forgot your password?": ask by name; a link goes to the name's verified
# email (if it has one). The reply never says whether it does.
class PasswordResetsController < ApplicationController
  rate_limit to: RateLimits::EMAIL_PER_IP, within: RateLimits::WINDOW, only: :create,
             store: RateLimits, with: :too_many_attempts
  rate_limit to: RateLimits::EMAIL_PER_NAME, within: RateLimits::NAME_WINDOW, only: :create, name: "name",
             by: -> { Username.key_for(params[:username]) }, store: RateLimits, with: :too_many_attempts
  rate_limit to: RateLimits::PASSWORD_PER_IP, within: RateLimits::WINDOW, only: :update,
             store: RateLimits, with: :too_many_attempts

  before_action :find_user, only: [ :edit, :update ]

  def new; end

  def create
    name = Username.new(params[:username])
    user = User.claimed(name) if name.valid?
    AccountMailer.password_reset(user).deliver_later if user&.reset_email
    redirect_to root_path, notice: "If #{name} has a confirmed email address, we've sent it a link to choose a new password. " \
                                   "The link works for 15 minutes."
  end

  def edit; end

  def update
    if params[:password].blank?
      @errors = [ "Choose a new password." ]
      render :edit, status: :unprocessable_content
    elsif @user.update(password: params[:password], password_confirmation: params[:password_confirmation])
      redirect_to root_path, notice: "Password changed. Log in as #{@user.username} with your new password."
    else
      @errors = @user.errors.full_messages
      render :edit, status: :unprocessable_content
    end
  end

  private

  def find_user
    @user = User.find_by_password_reset_token(params[:token])
    redirect_to new_password_reset_path, alert: "That link has expired or was already used. Ask for a new one." unless @user
  end
end
