module Framework
  # Weapons (plans/2026-12-19-3-weapons-and-inventory.md): generic kinds, each
  # with stats that feed HitChance (to_hit: added to the chance; reach: extra
  # cells) and a rarity (a weight for finds). Worlds say which kinds they have
  # art for (world::Weapons.kinds); the kinds themselves never name a world.
  # Damage is always one heart (Health). Shops sell them (plans/2026-12-19-5-
  # shop-connection-reach.md): the cheapest, the commonest, for about ten
  # chests' worth of coins (a chest averages 38: Treasure::CHEST), and rarer
  # ones for more, PRICE × the commonest rarity ÷ theirs, in 50s. Pure.
  module Weapons
    PRICE = 400
    COMMONEST = 30

    Weapon = Data.define(:kind, :name, :to_hit, :reach, :rarity) do
      def price = ((PRICE * COMMONEST / rarity.to_f) / 50).round * 50
      def as_wire = { kind: kind, name: name, to_hit: to_hit, reach: reach, price: price }
    end

    ALL = [
      [ "dagger", "Dagger", 0.10, 0, 30 ],
      [ "club", "Club", 0.05, 0.25, 30 ],
      [ "hammer", "Hammer", 0.05, 0.25, 25 ],
      [ "pickaxe", "Pickaxe", 0.05, 0.25, 20 ],
      [ "pitchfork", "Pitchfork", 0.05, 0.75, 20 ],
      [ "axe", "Axe", 0.10, 0.25, 20 ],
      [ "sword", "Sword", 0.15, 0.25, 15 ],
      [ "mace", "Mace", 0.15, 0.25, 12 ],
      [ "spear", "Spear", 0.05, 1, 12 ],
      [ "staff", "Staff", 0.10, 0.75, 10 ],
      [ "broadsword", "Broadsword", 0.20, 0.25, 8 ],
      [ "bow", "Bow", 0, 3, 8 ],
      [ "long_sword", "Long sword", 0.20, 0.5, 6 ],
      [ "battle_axe", "Battle axe", 0.20, 0.5, 6 ],
      [ "wand", "Wand", 0.10, 2, 4 ],
      # Guns, for worlds that shoot (Doom's foam darts and upgrades): they
      # reach across a room, and the rarest further. Damage is still one heart.
      [ "foam_dart", "Foam dart blaster", 0, 4, 30 ],
      [ "chainsaw", "Chainsaw", 0.20, 0.25, 15 ],
      [ "shotgun", "Shotgun", 0.10, 4, 15 ],
      [ "double_shotgun", "Double shotgun", 0.20, 3, 10 ],
      [ "chaingun", "Chaingun", 0.10, 6, 10 ],
      [ "rocket_launcher", "Rocket launcher", 0.15, 8, 6 ],
      [ "plasma_rifle", "Plasma rifle", 0.15, 8, 5 ],
      [ "energy_cannon", "Energy cannon", 0.25, 10, 3 ]
    ].to_h { |kind, name, to_hit, reach, rarity| [ kind, Weapon.new(kind:, name:, to_hit:, reach:, rarity:) ] }.freeze

    # How often each container kind (Treasure::KINDS) holds a weapon.
    ODDS = { "small" => 0, "barrel" => 0.05, "chest" => 0.2, "big_chest" => 0.5, "rack" => 1 }.freeze

    def self.get(kind) = ALL[kind.to_s]

    # A world's weapons for its pages: stats and art (a tile or model key),
    # from the world's {kind => art}.
    def self.for_page(art) = art.map { |kind, picture| get(kind).as_wire.merge(art: picture) }

    # The weapon kind found in a +container+ kind, or nil: one of the
    # +available+ kinds (the world's) not yet +owned+, weighted by rarity.
    def self.find(container, rng:, owned:, available:)
      return nil unless rng.rand < ODDS.fetch(container)

      choices = (available - owned).filter_map { get(it) }
      return nil if choices.empty?

      pick = rng.rand * choices.sum(&:rarity)
      choices.find { (pick -= it.rarity) < 0 }&.kind || choices.last.kind
    end
  end
end
