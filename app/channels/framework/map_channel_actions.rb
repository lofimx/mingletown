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
  #   attacked       {by, target, hit, hearts, refill_at} (a swing: target nil if nobody was in reach)
  #   knocked_out    {username, by, x, z}               (out of hearts: back at the spawn, hearts full)
  # Server -> client (to the subscriber only):
  #   roster         {players: [...]}
  #   containers     {open: [{x, z, closes_at}]}        (open when you joined)
  #   found          {x, z, kind, opened, coins, kept}  (what you found in a container)
  #   sign           {x, z, name, text, dynamic, note, can_write, can_moderate, history} (a sign you read)
  #   sign_refused   {x, z, message}                    (your note wasn't added, and why)
  #   evicted        {}                                 (your name was taken over)
  #   space_closed   {}                                 (the space closed, or you may no longer be in it)
  #   signal         {from, signal_type, payload}       (WebRTC, via your signal stream)
  module MapChannelActions
    extend ActiveSupport::Concern

    SIGNAL_TYPES = %w[ request_offer offer answer ice media_state call_group call_ended ].freeze
    MAX_LINES = 10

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

      @player.move_to(x: x, z: z, facing: facing)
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

    # The action button: uses the container or sign at x, z, if it's within
    # reach of where this player last reported being (Framework::Reach).
    def use(data)
      return unless joined?

      usable = reachable(data) or return
      if usable["kind"] == "sign"
        transmit(SignNotes.read(@map, usable, claimed: claimed?, moderator: moderator?))
      elsif Treasure::KINDS.include?(usable["kind"])
        open_container(usable)
      end
    end

    # A note on a dynamic sign within reach: claimed names only.
    def write_sign(data)
      return unless joined? && claimed?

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

    # The attack button, in spaces that allow combat, between people up for a
    # fight (claimed names: CombatSwitch). Swings at whoever in reach it's
    # likeliest to hit (HitChance), once a second; a hit costs a heart
    # (Health), and the last heart sends them back to the spawn.
    def attack(_data = {})
      return unless joined? && fresh_map.space.combat?

      @player.reload
      now = Time.current
      return unless @player.up_for_a_fight? && claimed? && Health.may_attack?(last_attack_at: @player.last_attack_at, now: now)

      @player.update_columns(last_attack_at: now)
      target, chance = best_target
      return broadcast(type: "attacked", by: @player.username, target: nil, hit: false) unless target

      strike(target, hit: Dice.rng.rand < chance, now: now)
    end

    def heartbeat
      return if Presence.heartbeat(username, presence_token)

      transmit({ type: "evicted" })
      stop_all_streams
    end

    private

    def world = self.class.module_parent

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

    # The usable at the cell in +data+, if this player can reach it.
    def reachable(data)
      x = Integer(data["x"], exception: false)
      z = Integer(data["z"], exception: false)
      return nil unless x && z

      usable = fresh_map.usable_at(x, z)
      usable if usable && Reach.within?({ "x" => @player.x, "z" => @player.z }, x, z)
    end

    def open_container(usable)
      x, z, kind = usable.values_at("x", "z", "kind")
      result = Containers.open(map: @map, x: x, z: z, kind: kind, player: @player, claimed: claimed?)
      broadcast(type: "opened", x: x, z: z, closes_at: ms(result.closes_at)) if result.opened
      transmit({ type: "found", x: x, z: z, kind: kind, opened: result.opened, coins: result.coins, kept: result.kept })
    end

    def claimed? = User.claimed(username).present?

    # The other fighter on this map this player is likeliest to hit, and the chance.
    def best_target
      me = { "x" => @player.x, "z" => @player.z, "facing" => @player.facing }
      fighters = world::Player.where(username_key: @map.occupant_keys - [ username.key ]).where.not(combat_on_at: nil)
      fighters.map { [ it, HitChance.for(attacker: me, target: { "x" => it.x, "z" => it.z }) ] }.select { it[1].positive? }.max_by { it[1] }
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
        broadcast(type: "attacked", by: @player.username, target: target.username, hit: true, hearts: 0)
        broadcast(type: "knocked_out", username: target.username, by: @player.username, x: spawn["x"], z: spawn["z"])
      else
        target.update_columns(hearts: hearts, last_hit_at: now) if hit
        wire = target.as_wire(now: now)
        broadcast(type: "attacked", by: @player.username, target: target.username, hit: hit, hearts: wire[:hearts], refill_at: wire[:refill_at])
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
