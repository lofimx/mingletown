module Kenneymini
  # A name's Kenney Mini profile. Keyed by name, so an unclaimed name's profile
  # is inherited by whoever uses that name next.
  class Player < ApplicationRecord
    belongs_to :map, class_name: "Kenneymini::Map", optional: true

    validates :username_key, presence: true, uniqueness: true
    validates :character, inclusion: { in: Character::ALL }, allow_nil: true

    def self.for(username)
      find_or_create_by!(username_key: username.key) { |p| p.username = username.display }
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
