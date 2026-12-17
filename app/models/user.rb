# A *claimed* Mingle Town name. Unclaimed names never get a row here.
class User < ApplicationRecord
  has_secure_password

  validates :username, presence: true
  validates :username_key, presence: true, uniqueness: true
  validates :password, length: { minimum: 8 }, allow_nil: true
  validate :username_format
  validates :email, length: { maximum: 254 }, format: { with: URI::MailTo::EMAIL_REGEXP }, allow_nil: true

  before_validation { self.username_key = Username.key_for(username) }

  # An optional email, used only to reset the password. Never shown to others.
  normalizes :email, with: ->(email) { email.strip.downcase.presence }
  before_save { self.email_verified_at = nil if will_save_change_to_email? }

  # Verification links (2 days) only work for the email they were sent to.
  generates_token_for(:email_verification, expires_in: 2.days) { email }

  def self.claimed(username) = find_by(username_key: Username.key_for(username))

  def email_verified? = email.present? && email_verified_at.present?

  def verify_email! = update!(email_verified_at: Time.current)

  # Where password-reset links may go: a verified email, or nil.
  def reset_email = (email if email_verified?)

  private

  def username_format
    errors.add(:username, "must be 2-20 letters, digits, '_' or '-'") unless Username.new(username).valid?
  end
end
