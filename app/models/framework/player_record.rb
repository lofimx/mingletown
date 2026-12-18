module Framework
  # A name's profile in one world: its character and where it is. Keyed by
  # name, so an unclaimed name's profile is inherited by whoever uses that
  # name next. Included by each world's Player model (its module_parent
  # defines Map and Character).
  module PlayerRecord
    extend ActiveSupport::Concern

    included do
      belongs_to :map, class_name: "#{module_parent}::Map", optional: true

      validates :username_key, presence: true, uniqueness: true
      validates :character, inclusion: { in: module_parent::Character::ALL }, allow_nil: true
    end

    class_methods do
      def for(username)
        find_or_create_by!(username_key: username.key) { |p| p.username = username.display }
      end
    end

    def character_chosen? = character.present?

    # Places the player on +map+: at +at+ (e.g. a portal's arrival point) if given,
    # otherwise where they last were on that map, otherwise at its spawn. An
    # arrival point outside the map (it was made smaller since) is ignored.
    def enter(map, at: nil)
      at = nil if at && !map.in_bounds?(at["x"], at["z"])
      if at
        update!(map: map, x: at["x"], z: at["z"], facing: 0.0)
      elsif map_id != map.id || x.nil?
        update!(map: map, x: map.spawn["x"], z: map.spawn["z"], facing: 0.0)
      end
    end

    def move_to(x:, z:, facing:)
      update_columns(x: x, z: z, facing: facing, updated_at: Time.current)
    end

    def as_wire
      { username: username, character: character, x: x, z: z, facing: facing }
    end
  end
end
