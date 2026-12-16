module Kenneymini
  # A place inside Kenney Mini with its own maps, chat and moderators: a team's
  # office, a board-game night, a chatroom. The world's own space ("town") holds
  # Plaza and Meeting Room; it's always public and can't be deleted.
  class Space < ApplicationRecord
    VISIBILITIES = %w[ public unlisted private ].freeze
    ACCESSES = %w[ members password ].freeze
    RESERVED_SLUGS = %w[ new admin editor ].freeze
    SLUG = /\A[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?\z/
    MAX_PER_CREATOR = 3
    MAX_MAPS = 10

    has_secure_password validations: false

    has_many :maps, class_name: "Kenneymini::Map", dependent: :destroy
    has_many :roles, class_name: "Kenneymini::SpaceRole", dependent: :delete_all
    has_many :passes, class_name: "Kenneymini::SpacePass", dependent: :delete_all
    belongs_to :home_map, class_name: "Kenneymini::Map", optional: true

    validates :name, presence: true, length: { maximum: 40 }
    validates :slug, uniqueness: true, format: { with: SLUG, message: "must be 1–40 lowercase letters, numbers and dashes" },
                     exclusion: { in: RESERVED_SLUGS, message: "is reserved" }
    validates :visibility, inclusion: { in: VISIBILITIES }
    validates :access, inclusion: { in: ACCESSES }
    validates :password, length: { minimum: 6, maximum: 72 }, allow_nil: true
    validate :password_space_has_a_password
    validate :town_stays_public

    before_save :bump_password_version, if: :password_digest_changed?

    # Deleting is always soft: the maps, chat and roles stay, and moderators or admins can restore it.
    scope :live, -> { where(deleted_at: nil) }
    scope :deleted, -> { where.not(deleted_at: nil) }
    scope :listed, -> { live.where(visibility: "public", town: false) }

    def self.town = find_by!(town: true)

    # How many more spaces +username+ may create.
    def self.can_create?(username) = live.where(created_by_key: username.key).count < MAX_PER_CREATOR

    def to_param = slug

    def deleted? = deleted_at.present?

    def private? = visibility == "private"

    def password_protected? = private? && access == "password"

    def members_only? = private? && access == "members"

    def maps_full? = !town? && maps.live.count >= MAX_MAPS

    def soft_delete!
      raise ActiveRecord::RecordNotDestroyed.new("#{name} is the world's own space, so it can't be deleted.", self) if town?

      update!(deleted_at: Time.current)
    end

    def restore! = update!(deleted_at: nil)

    # What +username+ (in the browser session holding +presence_token+) may do here.
    # +session_passes+: unclaimed names' password passes, {space id => password version}.
    def access_for(username, presence_token:, session_passes: {})
      user = User.claimed(username)
      role = role_for(username, presence_token)
      role&.touch if role&.unclaimed?
      SpaceAccess.decide(visibility: visibility, access: access, deleted: deleted?, role: role&.role,
        world_moderator: Moderator.for?(user), pass: pass?(username, user, session_passes))
    end

    # The live role entry for +username+ in this browser session, if any.
    def role_for(username, presence_token)
      role = roles.find_by(username_key: username.key)
      role if role&.live_for?(presence_token)
    end

    def moderators = roles.where(role: "moderator").order(:username)

    def members = roles.where(role: "member").order(:username)

    def created_by?(username) = created_by_key == username.key

    # The password, checked; claimed names keep their pass until the password changes.
    def admit_with_password(username, password)
      return false unless password_protected? && authenticate(password.to_s)

      passes.find_or_initialize_by(username_key: username.key).update!(password_version: password_version) if User.claimed(username)
      true
    end

    # Adds +name+ as a moderator or member, or changes their role. Returns nil,
    # or a message saying why not.
    def grant(name, role)
      username = Username.new(name)
      return "“#{username}” isn't a valid name." unless username.valid?
      return "Choose moderator or member." unless SpaceRole::ROLES.include?(role)

      user = User.claimed(username)
      bound = nil
      unless user
        return "#{username} needs a password before they can be a moderator." if role == "moderator"

        bound = Presence.find_by(username_key: username.key)&.token
        return "#{username} isn't online. Names without a password can only be added while someone is using them." unless bound
      end

      entry = roles.find_or_initialize_by(username_key: username.key)
      return "#{entry.username} is the last moderator. Add another moderator first." if sole_moderator?(entry) && role != "moderator"

      entry.update!(username: user&.username || username.display, role: role, bound_token: bound)
      nil
    end

    # Removes +username_key+'s role. Returns nil, or a message saying why not.
    def revoke(username_key)
      entry = roles.find_by(username_key: username_key)
      return "They don't have a role here." unless entry
      return "#{entry.username} is the last moderator. Add another moderator first." if sole_moderator?(entry)

      entry.destroy!
      nil
    end

    # Everyone in the space re-checks whether they may still be here (see MapChannel).
    def access_stream = "kenneymini:space:#{id}"

    def access_changed! = ActionCable.server.broadcast(access_stream, { type: "access_changed" })

    private

    def sole_moderator?(entry) = entry.persisted? && entry.moderator? && moderators.count == 1

    def pass?(username, user, session_passes)
      return false unless password_protected?
      return passes.exists?(username_key: username.key, password_version: password_version) if user

      session_passes.to_h[id.to_s] == password_version
    end

    def bump_password_version
      self.password_version += 1
    end

    def password_space_has_a_password
      errors.add(:password, "is needed for a password-protected space") if password_protected? && password_digest.blank?
    end

    def town_stays_public
      errors.add(:visibility, "of the world's own space must stay public") if town? && visibility != "public"
    end
  end
end
