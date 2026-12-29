module Framework
  # A map in a space. Included by each world's Map model, whose module_parent
  # (the world) defines WORLD and Space; map_data's format is the world's own.
  module MapRecord
    extend ActiveSupport::Concern

    # explicit: click a player to call; room: everyone on the map is in one call;
    # proximity: players near each other are connected automatically.
    VIDEO_MODES = %w[ explicit room proximity ].freeze

    included do
      belongs_to :space, class_name: "#{module_parent}::Space"

      validates :name, :slug, presence: true
      validates :slug, uniqueness: { scope: :space_id }, format: { with: /\A[a-z0-9-]+\z/ }
      validates :video_mode, inclusion: { in: VIDEO_MODES }
      validates :capacity, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true

      # Deleting is always soft: deleted maps vanish for players but keep their
      # data, chat archive and slug, and moderators can restore them.
      scope :live, -> { where(deleted_at: nil) }
      scope :deleted, -> { where.not(deleted_at: nil) }
    end

    def deleted? = deleted_at.present?

    # The space's home map: where people arrive. It can't be deleted.
    def home? = space.home_map_id == id

    # Refuses the home map: players need somewhere to go.
    def soft_delete!
      raise ActiveRecord::RecordNotDestroyed.new("#{name} is #{space.name}'s home map, so it can't be deleted.", self) if home?

      update!(deleted_at: Time.current)
    end

    def restore! = update!(deleted_at: nil)

    def to_param = slug

    def spawn = map_data.fetch("spawn")

    def portals = map_data.fetch("portals", [])

    # Portals players can use: those leading to deleted maps are hidden (not
    # removed, so restoring the destination brings them back).
    def visible_portals
      live_slugs = space.maps.live.where(slug: portals.map { it["to"] }).pluck(:slug)
      portals.select { live_slugs.include?(it["to"]) }
    end

    # map_data as players see it, with what they can use.
    def player_map_data = map_data.merge("portals" => visible_portals, "usables" => usables)

    # What the action button can use on this map: containers and signs, the
    # top one on each cell. The world says what each object is
    # (world::Usables.describe); signs carry their text, whether visitors
    # can write on them and their link, if any; characters to talk to (npc),
    # what they say.
    def usables
      map_data.fetch("objects", []).reverse.filter_map { |object| usable(object) }.uniq { [ it["x"], it["z"] ] }
        .sort_by { [ it["z"], it["x"] ] }
    end

    def usable_at(x, z) = usables.find { it["x"] == x && it["z"] == z }

    # The portal on this map that leads to +target+, if any.
    def portal_to(target) = portals.find { |p| p["to"] == target.slug }

    def stream = "#{world::WORLD}:map:#{id}"

    def location = "map:#{id}"

    def occupant_keys = Presence.online_keys(world: world::WORLD, location: location)

    def occupant?(username) = occupant_keys.include?(username.key)

    # Whether +username+ would be turned away (people already here don't count against themselves).
    def full_for?(username)
      return false if capacity.nil?

      (occupant_keys - [ username.key ]).size >= capacity
    end

    # Its chat room (ChatRoom.map).
    def chat_id = id.to_s

    # Whether +player+, at +x+, +z+, couldn't get away from there (Trapped).
    # Only where the map is a grid of ground and objects: Doom's walls are its WAD's.
    def trapped?(x, z, player = nil)
      open = open_cells(player) or return false

      start = spawn.values_at("x", "z").map(&:round)
      Trapped.at?([ x.round, z.round ], open:, outs: ways_out(player), start:, hops: hops)
    end

    def in_bounds?(x, z)
      x.between?(-0.5, map_data["width"] - 0.5) && z.between?(-0.5, map_data["height"] - 0.5)
    end

    private

    # The cells +player+ can stand on, or nil if the map isn't a grid.
    def open_cells(_player)
      return unless map_data["ground"].is_a?(Array)

      map_data["ground"].map { it.values_at("x", "z") }.to_set - map_data.fetch("objects", []).select { it["blocks"] }.map { it.values_at("x", "z") }
    end

    # The cells from which +player+ can leave the map.
    def ways_out(_player) = visible_portals.map { it.values_at("x", "z") }.to_set

    # Steps further than the next cell, by where they're taken from.
    def hops = {}

    def world = self.class.module_parent

    def usable(object)
      described = world::Usables.describe(object) or return nil
      entry = { "x" => object["x"], "z" => object["z"], **described }
      text = object.dig("sign", "text").to_s
      case described["kind"]
      when "npc" then entry.merge("text" => text)
      when "sign"
        link = object.dig("sign", "link")
        entry.merge("text" => text, "dynamic" => object.dig("sign", "dynamic") == true, **({ "link" => link } if link.is_a?(Hash)))
      else entry
      end
    end
  end
end
