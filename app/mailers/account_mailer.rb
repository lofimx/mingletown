# Mail about a claimed name: confirming its email, and resetting its password.
class AccountMailer < ApplicationMailer
  def verify_email(user)
    @user = user
    @url = verify_email_url(user.generate_token_for(:email_verification))
    mail to: user.email, subject: "Confirm your email for #{user.username} on Mingle Town"
  end

  def password_reset(user)
    @user = user
    @url = edit_password_reset_url(user.password_reset_token)
    mail to: user.reset_email, subject: "Reset the password for #{user.username} on Mingle Town"
  end
end
