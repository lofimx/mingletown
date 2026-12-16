module Kenneymini
  class Map < ApplicationRecord
    # explicit: click a player to call; room: everyone on the map is in one call;
    # proximity: players near each other are connected automatically.
    VIDEO_MODES = %w[ explicit room proximity ].freeze

    validates :name, :slug, presence: true
    validates :slug, uniqueness: true, format: { with: /\A[a-z0-9-]+\z/ }
    validates :video_mode, inclusion: { in: VIDEO_MODES }
    validates :capacity, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true

    DEFAULT_SLUG = "plaza"

    # Deleting is always soft: deleted maps vanish for players but keep their
    # data, chat archive and slug, and moderators can restore them.
    scope :live, -> { where(deleted_at: nil) }
    scope :deleted, -> { where.not(deleted_at: nil) }

    def self.default = live.find_by(slug: DEFAULT_SLUG) || live.order(:id).first

    def deleted? = deleted_at.present?

    def default? = slug == DEFAULT_SLUG

    # Refuses the default map: players need somewhere to go.
    def soft_delete!
      raise ActiveRecord::RecordNotDestroyed.new("The default map can't be deleted.", self) if default?

      update!(deleted_at: Time.current)
    end

    def restore! = update!(deleted_at: nil)

    def to_param = slug

    def spawn = map_data.fetch("spawn")

    def in_bounds?(x, z) = x.to_i.between?(0, map_data["width"] - 1) && z.to_i.between?(0, map_data["height"] - 1)

    def portals = map_data.fetch("portals", [])

    # Portals players can use: those leading to deleted maps are hidden (not
    # removed, so restoring the destination brings them back).
    def visible_portals
      live_slugs = Map.live.where(slug: portals.map { it["to"] }).pluck(:slug)
      portals.select { live_slugs.include?(it["to"]) }
    end

    # map_data as players see it.
    def player_map_data = map_data.merge("portals" => visible_portals)

    # The portal on this map that leads to +target+, if any.
    def portal_to(target) = portals.find { |p| p["to"] == target.slug }

    def stream = "kenneymini:map:#{id}"

    def location = "map:#{id}"

    def occupant_keys = Presence.online_keys(world: WORLD, location: location)

    def occupant?(username) = occupant_keys.include?(username.key)

    # Whether +username+ would be turned away (people already here don't count against themselves).
    def full_for?(username)
      return false if capacity.nil?

      (occupant_keys - [ username.key ]).size >= capacity
    end

    def in_bounds?(x, z)
      x.between?(-0.5, map_data["width"] - 0.5) && z.between?(-0.5, map_data["height"] - 0.5)
    end
  end
end
