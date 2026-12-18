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
  # Server -> client (to the subscriber only):
  #   roster         {players: [...]}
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
  end
end
