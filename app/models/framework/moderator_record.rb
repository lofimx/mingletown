module Framework
  # A World moderator: a claimed name that moderates every space in one world
  # (Space moderators are SpaceRoles). Moderation needs a password: unclaimed
  # names can be used by anyone, so they can't hold a role.
  #
  # Included by each world's Moderator model.
  module ModeratorRecord
    extend ActiveSupport::Concern

    included do
      validates :username, :username_key, presence: true
      validates :username_key, uniqueness: true
    end

    class_methods do
      def for?(user) = user.present? && exists?(username_key: user.username_key)

      def grant!(user) = find_or_create_by!(username_key: user.username_key) { it.username = user.username }

      def revoke!(user) = where(username_key: user.username_key).delete_all
    end
  end
end
