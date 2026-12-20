module Framework
  # Shops (plans/2026-12-19-5-shop-connection-reach.md): a world's weapons for
  # sale at their Weapons#price, cheapest first, and buying one.
  module Shop
    # The weapons for sale, from the world's kinds, cheapest first (the
    # world's order among equal prices).
    def self.wares(kinds) = kinds.filter_map { Weapons.get(it) }.each_with_index.sort_by { |w, i| [ w.price, i ] }.map(&:first)

    # Buys +kind+ for +player+ (one of the world's +kinds+): the coins go and
    # the weapon is kept (and held, if their hands are empty), under a row
    # lock so two purchases can't spend the same coins. Returns nil, or why
    # not: "unknown", "unclaimed", "owned" or "coins".
    def self.buy(player:, kind:, kinds:, claimed:)
      weapon = wares(kinds).find { it.kind == kind } or return "unknown"
      return "unclaimed" unless claimed

      player.with_lock do
        next "owned" if player.weapons.include?(kind)
        next "coins" if player.coins < weapon.price

        player.update!(coins: player.coins - weapon.price)
        player.give(kind)
        nil
      end
    end
  end
end
