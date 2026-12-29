module Framework
  # A name's profile in one world: its character and where it is. Keyed by
  # name, so an unclaimed name's profile is inherited by whoever uses that
  # name next. Included by each world's Player model (its module_parent
  # defines Map and Character).
  module PlayerRecord
    extend ActiveSupport::Concern

    included do
      belongs_to :map, class_name: "#{module_parent}::Map", optional: true
      has_many :inventory_items, class_name: "#{module_parent}::InventoryItem", foreign_key: :player_id, inverse_of: :player

      validates :username_key, presence: true, uniqueness: true
      validates :character, inclusion: { in: module_parent::Character::ALL }, allow_nil: true
    end

    class_methods do
      def for(username)
        find_or_create_by!(username_key: username.key) { |p| p.username = username.display }
      end

      # When +username+ was last on a map of this world (entering it, or walking), or nil.
      def last_played(username) = where.not(map_id: nil).where(username_key: username.key).pick(:updated_at)
    end

    def character_chosen? = character.present?

    # Places the player on +map+: at +at+ (e.g. a portal's arrival point) if given,
    # otherwise where they last were on that map, otherwise at its spawn. An
    # arrival point outside the map (it was made smaller since) is ignored.
    # They face the way the arrival point or spawn says, if it says (Doom's
    # starts do), else south.
    def enter(map, at: nil)
      at = nil if at && !map.in_bounds?(at["x"], at["z"])
      if at
        update!(map: map, x: at["x"], z: at["z"], facing: at["facing"] || 0.0)
      elsif map_id != map.id || x.nil?
        update!(map: map, x: map.spawn["x"], z: map.spawn["z"], facing: map.spawn["facing"] || 0.0)
      end
      free(map) if map.trapped?(x, z, self)
      touch # they're playing here now (last_played), even where they were already
    end

    # Whether they were just put somewhere else because they couldn't get out of where they were.
    def freed? = @freed == true

    # A move reported on +on+ (the map whose channel sent it). It's ignored,
    # returning false, if they've gone to another map since: a portal's last
    # report can arrive after the next map's page has placed them there.
    def move_to(x:, z:, facing:, on:)
      moved = self.class.where(id: id, map_id: on.id).update_all(x: x, z: z, facing: facing, updated_at: Time.current) == 1
      assign_attributes(x: x, z: z, facing: facing) if moved
      moved
    end

    # For other players: where they are, and for fights, whether they're up
    # for one and their hearts (with when they're full again, in ms, if hurt),
    # and the weapon they hold, if any.
    def as_wire(now: Time.current)
      hearts_now = Health.now(hearts: hearts, last_hit_at: last_hit_at, now: now)
      wire = { username: username, character: character, x: x, z: z, facing: facing, fighting: up_for_a_fight?, hearts: hearts_now }
      wire[:weapon] = wielding if wielding
      hearts_now < Health::MAX ? wire.merge(refill_at: ((last_hit_at + Health::REFILL_AFTER).to_f * 1000).round) : wire
    end

    # The weapon kinds this player has kept, oldest first.
    def weapons = inventory_items.order(:created_at, :id).pluck(:item).select { Weapons.get(it) }

    # The weapon held (Weapons::Weapon), or nil for bare hands.
    def weapon = Weapons.get(wielding)

    # Keeps a weapon, held at once if the hands are empty. False if it isn't
    # a weapon or is already kept (one of each).
    def give(kind)
      return false unless Weapons.get(kind)

      inventory_items.create!(item: kind)
      update!(wielding: kind) unless wielding
      true
    rescue ActiveRecord::RecordNotUnique
      false
    end

    # Holds a kept weapon, or nothing (nil). False for one not kept.
    def wield(kind)
      return false unless kind.nil? || inventory_items.exists?(item: kind)

      update!(wielding: kind)
      true
    end

    # Up for a fight (CombatSwitch): switching on keeps the first time it was
    # switched on, so it can't be used to extend or reset the lock. Returns
    # nil, or why it can't be switched off yet.
    def switch_combat(on, now: Time.current)
      if on
        update!(combat_on_at: now) unless combat_on_at
      elsif CombatSwitch.may_turn_off?(on_at: combat_on_at, now: now)
        update!(combat_on_at: nil)
      else
        "It stays on until #{CombatSwitch.locked_until(combat_on_at).to_fs(:long)} (24 hours after you switched it on)."
      end
    end

    def up_for_a_fight? = combat_on_at.present?

    private

    # Out of a place there's no way out of: to where they'd wake out of
    # hearts, the map's spawn (a world may know better).
    def free(map)
      update!(x: map.spawn["x"], z: map.spawn["z"], facing: map.spawn["facing"] || 0.0)
      @freed = true
    end
  end
end
