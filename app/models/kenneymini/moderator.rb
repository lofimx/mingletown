module Kenneymini
  # A World moderator: a claimed name that moderates every Kenney Mini space
  # (Space moderators are SpaceRoles). Moderation needs a password: unclaimed
  # names can be used by anyone, so they can't hold a role.
  class Moderator < ApplicationRecord
    validates :username, :username_key, presence: true
    validates :username_key, uniqueness: true

    def self.for?(user) = user.present? && exists?(username_key: user.username_key)

    def self.grant!(user) = find_or_create_by!(username_key: user.username_key) { it.username = user.username }

    def self.revoke!(user) = where(username_key: user.username_key).delete_all
  end
end
