module Framework
  # Opening a container on a world's map (the shell around ContainerRules and
  # Treasure): marks it open for everyone, and rolls for treasure for the
  # opener if they haven't rolled in this container lately. Claimed names keep
  # their coins; unclaimed names see what they found but don't keep it, since
  # anyone could take the name next.
  module Containers
    Result = Data.define(:opened, :closes_at, :coins, :kept)

    def self.open(map:, x:, z:, kind:, player:, claimed:, now: Time.current, rng: Dice.rng)
      world = map.class.module_parent
      container = world::OpenedContainer.find_or_initialize_by(map_id: map.id, x: x, z: z)
      return Result.new(opened: false, closes_at: ContainerRules.closes_at(container.opened_at), coins: 0, kept: false) unless ContainerRules.opens?(opened_at: container.opened_at, now: now)

      container.update!(opened_at: now)
      coins = roll(world, map, x, z, kind, player, claimed, now, rng)
      Result.new(opened: true, closes_at: ContainerRules.closes_at(now), coins: coins, kept: claimed && coins.positive?)
    rescue ActiveRecord::RecordNotUnique # someone opened it at the same moment
      Result.new(opened: false, closes_at: ContainerRules.closes_at(now), coins: 0, kept: false)
    end

    # The containers still open on +map+: [{x, z, closes_at}].
    def self.open_on(map, now: Time.current)
      world = map.class.module_parent
      world::OpenedContainer.where(map_id: map.id).where("opened_at > ?", now - ContainerRules::OPEN_FOR)
        .map { { x: it.x, z: it.z, closes_at: ContainerRules.closes_at(it.opened_at) } }
    end

    def self.roll(world, map, x, z, kind, player, claimed, now, rng)
      record = world::TreasureRoll.find_or_initialize_by(username_key: player.username_key, map_id: map.id, x: x, z: z)
      return 0 unless ContainerRules.may_roll?(rolled_at: record.rolled_at, now: now)

      coins, turn = Treasure.roll(kind, rng: rng, turn: player.treasure_turns.fetch(kind, 0))
      record.update!(rolled_at: now)
      if claimed
        player.update!(treasure_turns: player.treasure_turns.merge(kind => turn))
        player.class.update_counters(player.id, coins: coins) if coins.positive?
      end
      coins
    end
    private_class_method :roll
  end
end
