# Opening the link from AccountMailer#verify_email. Works whether or not you're
# logged in: the signed token names the user and the email it was sent to.
class EmailVerificationsController < ApplicationController
  def show
    user = User.find_by_token_for(:email_verification, params[:token])
    return redirect_to root_path, alert: "That link has expired or the email has changed since. Send a new one from Settings." unless user

    user.verify_email!
    redirect_to(current_user == user ? settings_path : root_path, notice: "Email confirmed. You can now reset #{user.username}'s password if you forget it.")
  end
end
