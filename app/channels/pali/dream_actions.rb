module Pali
  # What the map channel does for the dream realm
  # (plans/2026-12-25-insomnia-gallia.md):
  #
  #   sleep  {x, z, at}: in a bed, on any map → travel {to, sleep: "asleep" |
  #       "awake"}: the player is already there (Pali::Dreams), so the page for it opens
  #   attack {x, z, near, at}: swings at the monster whose home is x, z and
  #       which the player sees at near → fought {x, z, hit, hearts, beaten,
  #       coins, magic_only, back_at}, or missed {} with nobody in reach
  #   cast   {spell | text, x, z, near, at}: says a spell, picked (its item) or
  #       typed or heard (text) → spell {item, cleared: {x, z} | fought: {...}},
  #       or fizzled {reason: "unknown" | "resting"}
  #   struck {x, z}: the monster there reached the player → hurt {hearts,
  #       refill_at}; out of hearts, travel {to, sleep: "fainted"}: they wake in
  #       the last village they visited, with everything they had
  #
  # Each player meets their own monsters, moved by their browser: where a
  # monster is, and that it struck, is the browser's word (believing it can
  # only help or hurt that player), but hits, hearts, spells and what's
  # beaten are decided here. Players never fight each other.
  module DreamActions
    def sleep(data)
      return unless joined?

      arrive(data)
      x, z = cell(data)
      bed = x && fresh_map.bed_at(x, z)
      return unless bed && Framework::Reach.within?({ "x" => @player.x, "z" => @player.z }, x, z)

      maps = space.maps.live.index_by(&:slug)
      target, at = Dreams.waking(bed:, from: @map, player: @player.reload, maps:, home: space.home_map)
      go(target, at, @map.era.dream? ? "awake" : "asleep") if target
    end

    def attack(data)
      return unless joined? && dreaming? && rested?

      arrive(data)
      foe = foe(data, HitChance::REACH + weapon&.reach.to_f) or return transmit({ type: "missed" })
      swing!
      chance = HitChance.for(attacker: { "x" => @player.x, "z" => @player.z, "facing" => @player.facing }, target: foe[:near], weapon:)
      hit = !foe[:monster].magic_only && Framework::Dice.rng.rand < chance
      transmit({ type: "fought", **strike_monster(foe, hit ? 1 : 0) })
    end

    def cast(data)
      return unless joined? && dreaming?
      return transmit({ type: "fizzled", reason: "resting" }) unless rested?

      arrive(data)
      known = @player.bag(@map.era).map { Catalogue.item(it) }.select(&:spell)
      spell = data["spell"] ? known.find { it.key == data["spell"] } : Spells.said(data["text"].to_s.first(200), known)
      return transmit({ type: "fizzled", reason: "unknown" }) unless spell

      swing!
      transmit({ type: "spell", item: spell.as_wire, **effect(spell, data) })
    end

    def struck(data)
      return unless joined? && dreaming?

      x, z = cell(data)
      return unless x && @map.monster_at(x, z)

      @player.reload
      now = Time.current
      return if @player.last_hit_at && now - @player.last_hit_at < Framework::Health::ATTACK_EVERY

      hearts = Framework::Health.after_hit(hearts: @player.hearts, last_hit_at: @player.last_hit_at, now:)
      return faint if hearts.zero?

      @player.update_columns(hearts:, last_hit_at: now)
      transmit({ type: "hurt", hearts:, refill_at: ms(now + Framework::Health::REFILL_AFTER) })
    end

    private

    HitChance = Framework::HitChance

    def dreaming? = @map.era.dream?

    def cell(data)
      x, z = Integer(data["x"], exception: false), Integer(data["z"], exception: false)
      [ x, z ] if x && z
    end

    # One swing or spell a second (Framework::Health).
    def rested? = Framework::Health.may_attack?(last_attack_at: @player.reload.last_attack_at, now: Time.current)

    def swing! = @player.update_columns(last_attack_at: Time.current)

    # The best weapon in the bag, or nil: bare hands.
    def weapon
      @player.bag(@map.era).filter_map { Framework::Weapons.get(Catalogue.item(it).weapon) }.max_by { [ it.reach, it.to_hit ] }
    end

    # The monster in +data+, if it's there, not beaten, and within +reach+ of
    # the player where they see it (never further from home than it goes).
    def foe(data, reach)
      x, z = cell(data)
      monster = x && fresh_map.monster_at(x, z) or return
      near = data["near"].is_a?(Hash) ? data["near"].slice("x", "z").transform_values { Float(it, exception: false) } : {}
      near = { "x" => x.to_f, "z" => z.to_f } unless near.values_at("x", "z").all? { it&.finite? }
      return if Math.hypot(near["x"] - x, near["z"] - z) > Monster::LEASH + 1
      return if Math.hypot(near["x"] - @player.x, near["z"] - @player.z) > reach

      deed = Deed.at(@player, @map, x, z)
      return if deed&.kind == "beaten" && !Monster.back?(deed.updated_at, now: Time.current)

      wounds = deed&.kind == "wounded" ? Monster.wounds_now(deed.wounds, deed.updated_at, now: Time.current) : 0
      { x:, z:, monster:, near:, wounds: }
    end

    def strike_monster(foe, harm)
      x, z, monster = foe.values_at(:x, :z, :monster)
      left = [ monster.hearts - foe[:wounds] - harm, 0 ].max
      told = { x:, z:, hit: harm.positive?, hearts: left, beaten: left.zero?, magic_only: monster.magic_only }
      return told if harm.zero?

      deed = Deed.note(@player, @map, x, z, left.zero? ? "beaten" : "wounded", wounds: monster.hearts - left)
      return told unless left.zero?

      Player.update_counters(@player.id, coins: monster.coins)
      told.merge(coins: monster.coins, back_at: ms(deed.updated_at + Monster::AWAY))
    end

    # What +spell+ does: clears what waits for it nearby, else strikes the monster in range, else only glitters.
    def effect(spell, data)
      done = Deed.on(@player, @map).where(kind: "cleared").pluck(:x, :z)
      near = fresh_map.map_data["objects"].select { it["spell"] == spell.key && done.exclude?([ it["x"], it["z"] ]) }
                      .map { [ it, Math.hypot(it["x"] - @player.x, it["z"] - @player.z) ] }.select { it[1] <= Spells::REACH }.min_by { it[1] }&.first
      if near
        Deed.note(@player, @map, near["x"], near["z"], "cleared")
        return { cleared: near.slice("x", "z") }
      end
      foe = foe(data, Spells::RANGE) or return {}
      { fought: strike_monster(foe, foe[:monster].harm(spell.key)) }
    end

    def faint
      refuge = space.maps.live.find_by(slug: @player.refuge) || space.maps.live.find_by(slug: Dreams::START)
      @player.update_columns(hearts: Framework::Health::MAX, last_hit_at: nil)
      go(refuge, refuge.spawn, "fainted") if refuge
    end

    def go(target, at, how)
      @player.enter(target, at:)
      transmit({ type: "travel", to: target.slug, sleep: how })
    end
  end
end
