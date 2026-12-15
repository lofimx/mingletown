# A *claimed* Mingle Town name. Unclaimed names never get a row here.
class User < ApplicationRecord
  has_secure_password

  validates :username, presence: true
  validates :username_key, presence: true, uniqueness: true
  validates :password, length: { minimum: 8 }, allow_nil: true
  validate :username_format

  before_validation { self.username_key = Username.key_for(username) }

  def self.claimed(username) = find_by(username_key: Username.key_for(username))

  private

  def username_format
    errors.add(:username, "must be 2-20 letters, digits, '_' or '-'") unless Username.new(username).valid?
  end
end
