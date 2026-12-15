module Kenneymini
  class Map < ApplicationRecord
    # explicit: click a player to call; room: everyone on the map is in one call;
    # proximity: players near each other are connected automatically.
    VIDEO_MODES = %w[ explicit room proximity ].freeze

    validates :name, :slug, presence: true
    validates :slug, uniqueness: true, format: { with: /\A[a-z0-9-]+\z/ }
    validates :video_mode, inclusion: { in: VIDEO_MODES }
    validates :capacity, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true

    def self.default = find_by(slug: "plaza") || order(:id).first

    def to_param = slug

    def spawn = map_data.fetch("spawn")

    def portals = map_data.fetch("portals", [])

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
