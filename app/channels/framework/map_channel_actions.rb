module Framework
  # Presence, movement and WebRTC signalling for one map in a world's space.
  # Included by each world's MapChannel; the channel's module_parent (the world)
  # defines WORLD, Map, Player and Roster.
  #
  # Server -> client (map stream, everyone on the map):
  #   player_joined  {player}
  #   player_left    {username}
  #   player_moved   {username, x, z, facing}
  #   call_lines     {username, lines: [{from, to}]}   (explicit mode visuals)
  #   map_updated    {}                                 (saved in the editor: reload)
  #   map_deleted    {to}                               (go to the space's home map)
  #   opened         {x, z, closes_at}                  (a container opened; closes_at in ms)
  #   sign_note      {x, z, note: {id, text, author, at}} (a dynamic sign's note changed; blank: cleared)
  #   attacked       {by, target, hit, hearts, refill_at, weapon} (a swing: target nil if nobody was in reach)
  #   wielded        {username, weapon}                 (someone now holds a weapon kind, or nothing: nil)
  #   knocked_out    {username, by, x, z}               (out of hearts: back at the spawn, hearts full)
  # Server -> client (to the subscriber only):
  #   roster         {players: [...]}
  #   containers     {open: [{x, z, closes_at}]}        (open when you joined)
  #   found          {x, z, kind, opened, coins, weapon, kept, had} (what you found in a container, or a
  #                  weapon you took: weapon {kind, name, to_hit, reach} or nil; had: you already had it)
  #   sign           {x, z, name, text, dynamic, note, can_write, can_moderate, history} (a sign you read)
  #   sign_refused   {x, z, message}                    (your note wasn't added, and why)
  #   out_of_reach   {x, z}                             (you used something too far away)
  #   shop           {x, z, coins, claimed, owned, items: [weapon + price]} (a shop you used)
  #   bought         {weapon, coins}                    (you bought a weapon kind; coins left)
  #   not_bought     {weapon, reason, coins}            (reason: unknown, unclaimed, owned or coins)
  #   gifted         {weapons, coins}                   (a moderator gave themselves weapon kinds or coins)
  #   evicted        {}                                 (your name was taken over)
  #   space_closed   {}                                 (the space closed, or you may no longer be in it)
  #   signal         {from, signal_type, payload}       (WebRTC, via your signal stream)
  module MapChannelActions
    extend ActiveSupport::Concern

    SIGNAL_TYPES = %w[ request_offer offer answer ice media_state call_group call_ended ].freeze
    MAX_LINES = 10
    GIFT_COINS = 1000

    class_methods do
      def signal_stream(username) = "#{module_parent::WORLD}:signal:#{username.key}"
    end

    def subscribed
      @map = world::Map.live.find_by(id: params[:map_id])
      return reject unless @map && may_enter?
      return reject if @map.full_for?(username)

      player = world::Player.for(username)
      return reject unless player.character_chosen?

      @player = player
      @player.enter(@map)
      @map = place(@player)
      Presence.locate(username, presence_token, world: world::WORLD, location: @map.location)

      stream_from @map.stream
      stream_from @map.space.access_stream, ->(_) { recheck_access }
      stream_from self.class.signal_stream(username)
      transmit({ type: "roster", players: world::Roster.for(@map) })
      transmit({ type: "containers", open: Containers.open_on(@map).map { it.merge(closes_at: ms(it[:closes_at])) } })
      broadcast(type: "player_joined", player: @player.as_wire)
      logger.info "[#{self.class.name}] #{username} joined #{@map.location}"
    end

    def unsubscribed
      return unless @player

      Presence.locate(username, presence_token, world: nil, location: nil)
      broadcast(type: "player_left", username: @player.username)
      logger.info "[#{self.class.name}] #{username} left #{@map.location}"
    end

    def move(data)
      return unless joined?

      x = Float(data["x"], exception: false)
      z = Float(data["z"], exception: false)
      facing = Float(data["facing"], exception: false) || 0.0
      return unless x && z && @map.in_bounds?(x, z)

      return unless @player.move_to(x: x, z: z, facing: facing, on: @map)

      broadcast(type: "player_moved", username: @player.username, x: x, z: z, facing: facing)
    end

    # Relays a WebRTC signal to one other player on this map (not to the whole map,
    # so session descriptions and ICE candidates only reach their recipient).
    def signal(data)
      return unless joined?

      to = Username.new(data["to"])
      return unless SIGNAL_TYPES.include?(data["signal_type"]) && to.valid? && @map.occupant?(to)

      ActionCable.server.broadcast(self.class.signal_stream(to),
        { type: "signal", from: @player.username, signal_type: data["signal_type"], payload: data["payload"] })
    end

    def call_lines(data)
      return unless joined?

      lines = Array(data["lines"]).first(MAX_LINES).filter_map do |line|
        next unless line.is_a?(Hash)

        line = line.stringify_keys
        { from: line["from"].to_s, to: line["to"].to_s }
      end
      broadcast(type: "call_lines", username: @player.username, lines: lines)
    end

    # The action button: uses the container, sign or weapon at x, z, if it's
    # within reach of where this player last reported being (Framework::Reach).
    def use(data)
      return unless joined?

      arrive(data)
      usable = reachable(data) or return out_of_reach(data)
      @player.reload # what they hold and have may have changed (another tab, a test)
      if usable["kind"] == "sign"
        transmit(SignNotes.read(@map, usable, claimed: claimed?, moderator: moderator?))
      elsif usable["kind"] == "weapon"
        take_weapon(usable)
      elsif usable["kind"] == "shop"
        transmit(shop(usable))
      elsif Treasure::KINDS.include?(usable["kind"])
        open_container(usable)
      end
    end

    # Holds a weapon this player has kept, or nothing (weapon nil). Claimed
    # names only, since only they keep things.
    def wield(data)
      return unless joined? && claimed?

      kind = data["weapon"].presence
      @player.reload
      broadcast(type: "wielded", username: @player.username, weapon: kind) if @player.wield(kind)
    end

    # A note on a dynamic sign within reach: claimed names only.
    def write_sign(data)
      return unless joined? && claimed?

      arrive(data)
      usable = reachable(data) or return
      return unless usable["kind"] == "sign" && usable["dynamic"]

      sign_changed(usable, SignNotes.write(@map, usable, text: data["text"], author: username))
    end

    # Moderators: clear a dynamic sign's note.
    def clear_sign(data)
      usable = moderated_sign(data) or return
      sign_changed(usable, SignNotes.clear(@map, usable, moderator: username))
    end

    # Moderators: put an earlier note back.
    def restore_sign(data)
      usable = moderated_sign(data) or return
      sign_changed(usable, SignNotes.restore(@map, usable, note_id: data["id"]))
    end

    # Buys a weapon at a shop in reach (Shop.buy); answers bought, or
    # not_bought and why.
    def buy(data)
      return unless joined?

      arrive(data)
      usable = reachable(data) or return out_of_reach(data)
      return unless usable["kind"] == "shop"

      @player.reload
      holding = @player.wielding
      kind = data["weapon"].to_s
      reason = Shop.buy(player: @player, kind: kind, kinds: world_weapons, claimed: claimed?)
      coins = @player.reload.coins
      transmit(reason ? { type: "not_bought", weapon: kind, reason: reason, coins: coins } : { type: "bought", weapon: kind, coins: coins })
      held(holding)
    end

    # Moderators (with a claimed name) give themselves every weapon of the
    # world they don't have (weapons: true) or GIFT_COINS (coins: true).
    def gift(data)
      return unless joined? && claimed? && moderator?

      @player.reload
      holding = @player.wielding
      weapons = data["weapons"] == true ? (world_weapons - @player.weapons).select { @player.give(it) } : []
      coins = data["coins"] == true ? GIFT_COINS : 0
      @player.class.update_counters(@player.id, coins: coins) if coins.positive?
      transmit({ type: "gifted", weapons: weapons, coins: coins })
      held(holding)
    end

    # The attack button, in spaces that allow combat, between people up for a
    # fight (claimed names: CombatSwitch). Swings at whoever in reach it's
    # likeliest to hit (HitChance), once a second; a hit costs a heart
    # (Health), and the last heart sends them back to the spawn.
    def attack(data = {})
      return unless joined? && fresh_map.space.combat?

      arrive(data)
      @player.reload
      now = Time.current
      return unless @player.up_for_a_fight? && claimed? && Health.may_attack?(last_attack_at: @player.last_attack_at, now: now)

      @player.update_columns(last_attack_at: now)
      target, chance = best_target(@player.weapon)
      return broadcast(type: "attacked", by: @player.username, target: nil, hit: false, weapon: @player.wielding) unless target

      strike(target, hit: Dice.rng.rand < chance, now: now)
    end

    def heartbeat
      return if Presence.heartbeat(username, presence_token)

      transmit({ type: "evicted" })
      stop_all_streams
    end

    private

    def world = self.class.module_parent

    # The map as +player+ finds it (a world may have several of one: Pali's castles).
    def place(_player) = @map

    # The space closed, or its access changed: tell this player if they must leave.
    def recheck_access
      transmit({ type: "space_closed" }) unless may_enter?
    end

    def may_enter?
      space = @map.space.reload
      space.access_for(username, presence_token: presence_token, session_passes: session_value(space.class.passes_session_key)).enter
    end

    # False for a subscription that was rejected (full or unknown map) but whose
    # client still sends actions.
    def joined? = @player.present?

    def broadcast(message) = ActionCable.server.broadcast(@map.stream, message)

    # The map as it is now: moderators may have edited it, or changed its
    # space's settings, since this player joined. Reloaded per action.
    def fresh_map = @map.reload

    # Where an action was sent from ({at: {x, z, facing}}), applied as a move
    # first: Action Cable may run this action before the move sent just ahead
    # of it, and reach is checked from where the player is.
    def arrive(data)
      at = data["at"]
      move(at) if at.is_a?(Hash)
    end

    # Something is there, but too far away: tells the player (nothing else).
    def out_of_reach(data)
      x = Integer(data["x"], exception: false)
      z = Integer(data["z"], exception: false)
      transmit({ type: "out_of_reach", x: x, z: z }) if x && z && fresh_map.usable_at(x, z)
    end

    # The usable at the cell in +data+, if this player can reach it.
    def reachable(data)
      x = Integer(data["x"], exception: false)
      z = Integer(data["z"], exception: false)
      return nil unless x && z

      usable = fresh_map.usable_at(x, z)
      usable if usable && Reach.within?({ "x" => @player.x, "z" => @player.z }, x, z, kind: usable["kind"])
    end

    def open_container(usable)
      x, z, kind = usable.values_at("x", "z", "kind")
      holding = @player.wielding
      result = Containers.open(map: @map, x: x, z: z, kind: kind, player: @player, claimed: claimed?)
      broadcast(type: "opened", x: x, z: z, closes_at: ms(result.closes_at)) if result.opened
      transmit({ type: "found", x: x, z: z, kind: kind, opened: result.opened, coins: result.coins,
                 weapon: Weapons.get(result.weapon)&.as_wire, kept: result.kept, had: false })
      held(holding)
    end

    # A weapon lying on the map: this player keeps one, if they're claimed and
    # haven't got one; it stays there for the next person.
    def take_weapon(usable)
      kind = usable["weapon"]
      holding = @player.wielding
      had = claimed? && @player.weapons.include?(kind)
      kept = claimed? && !had && @player.give(kind)
      transmit({ type: "found", x: usable["x"], z: usable["z"], kind: "weapon", opened: true, coins: 0,
                 weapon: Weapons.get(kind).as_wire, kept: kept, had: had })
      held(holding)
    end

    # A shop's wares (Shop.wares) and what this player has to spend.
    def shop(usable)
      { type: "shop", x: usable["x"], z: usable["z"], coins: @player.coins, claimed: claimed?, owned: @player.weapons,
        items: Shop.wares(world_weapons).map(&:as_wire) }
    end

    # The weapon kinds this world has art for.
    def world_weapons = self.class.module_parent::Weapons.kinds

    # Tells everyone if this player picked up a weapon into empty hands.
    def held(before)
      after = @player.reload.wielding
      broadcast(type: "wielded", username: @player.username, weapon: after) if after != before
    end

    def claimed? = User.claimed(username).present?

    # The other fighter on this map this player is likeliest to hit with
    # +weapon+ (nil: bare hands), and the chance.
    def best_target(weapon)
      me = { "x" => @player.x, "z" => @player.z, "facing" => @player.facing }
      fighters = world::Player.where(username_key: @map.occupant_keys - [ username.key ]).where.not(combat_on_at: nil)
      fighters.map { [ it, HitChance.for(attacker: me, target: { "x" => it.x, "z" => it.z }, weapon: weapon) ] }.select { it[1].positive? }.max_by { it[1] }
    end

    # Locks the target's row, so two hits at once both count.
    def strike(target, hit:, now:)
      target.with_lock { land(target, hit: hit, now: now) }
    end

    def land(target, hit:, now:)
      hearts = hit ? Health.after_hit(hearts: target.hearts, last_hit_at: target.last_hit_at, now: now) : nil
      if hearts&.zero?
        spawn = @map.spawn
        target.update_columns(hearts: Health::MAX, last_hit_at: nil, x: spawn["x"], z: spawn["z"])
        broadcast(type: "attacked", by: @player.username, target: target.username, hit: true, hearts: 0, weapon: @player.wielding)
        broadcast(type: "knocked_out", username: target.username, by: @player.username, x: spawn["x"], z: spawn["z"])
      else
        target.update_columns(hearts: hearts, last_hit_at: now) if hit
        wire = target.as_wire(now: now)
        broadcast(type: "attacked", by: @player.username, target: target.username, hit: hit, hearts: wire[:hearts], refill_at: wire[:refill_at],
          weapon: @player.wielding)
      end
    end

    def moderator?
      space = @map.space
      space.access_for(username, presence_token: presence_token, session_passes: session_value(space.class.passes_session_key)).moderate
    end

    # A dynamic sign anywhere on this map, for a moderator of its space.
    def moderated_sign(data)
      return nil unless joined? && moderator?

      usable = fresh_map.usable_at(Integer(data["x"], exception: false), Integer(data["z"], exception: false))
      usable if usable && usable["kind"] == "sign" && usable["dynamic"]
    end

    def sign_changed(usable, result)
      if result.is_a?(SignNotes::Refusal)
        transmit({ type: "sign_refused", x: usable["x"], z: usable["z"], message: result.message })
      else
        broadcast(type: "sign_note", x: usable["x"], z: usable["z"], note: result.as_wire)
      end
    end

    def ms(time) = (time.to_f * 1000).round
  end
end
