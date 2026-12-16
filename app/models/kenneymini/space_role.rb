module Kenneymini
  # A Space moderator or member. Moderators must be claimed names. Members may
  # be unclaimed: since anyone can use an unclaimed name, such an entry is bound
  # to the browser session using the name when it was added (bound_token, its
  # presence token) and lapses when that session ends: on logging out, when
  # someone else takes the name, or after a day unused.
  class SpaceRole < ApplicationRecord
    ROLES = %w[ moderator member ].freeze
    UNUSED_FOR = 1.day

    belongs_to :space, class_name: "Kenneymini::Space"

    validates :role, inclusion: { in: ROLES }
    validates :username, :username_key, presence: true
    validates :username_key, uniqueness: { scope: :space_id }
    validate :moderators_are_claimed

    def self.expire_session!(token) = where(bound_token: token).delete_all

    # Drops unclaimed entries whose browser session is over (see above).
    def self.expire_stale!
      bound = where.not(bound_token: nil)
      taken = bound.where("EXISTS (SELECT 1 FROM presences p WHERE p.username_key = km_space_roles.username_key AND p.token <> km_space_roles.bound_token)")
      unused = bound.where(updated_at: ...UNUSED_FOR.ago)
        .where("NOT EXISTS (SELECT 1 FROM presences p WHERE p.token = km_space_roles.bound_token)")
      taken.or(unused).delete_all
    end

    def unclaimed? = bound_token.present?

    def live_for?(presence_token) = !unclaimed? || bound_token == presence_token

    def moderator? = role == "moderator"

    private

    def moderators_are_claimed
      errors.add(:base, "#{username} needs a password before they can be a moderator.") if moderator? && unclaimed?
    end
  end
end
