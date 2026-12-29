module Framework
  # Chat for one browser tab in a world: the space, the current map, DMs and
  # call threads. Included by each world's ChatChannel; its module_parent (the
  # world) defines WORLD, Map, Space, Player, ChatMessage, ChatRead, CallThread and DmLock.
  #
  # Client -> server: history {room, before}, post {room, body}, read {room, id},
  #                   join_call {token}, leave_call
  # Server -> client: rooms {rooms, dm_locked}, history {room, messages, more},
  #                   message {message}, room {room}, error {room, reason}
  module ChatChannelActions
    extend ActiveSupport::Concern

    MAX_CALL_ROOMS = 20

    class_methods do
      def room_stream(room) = "#{module_parent::WORLD}:chat:#{room.key}"
      def user_stream(username) = "#{module_parent::WORLD}:chat:user:#{username.key}"
    end

    def subscribed
      @map = world::Map.live.find_by(id: params[:map_id])
      return reject unless @map && @map.space.access_for(username, presence_token: presence_token, session_passes: session_value(world::Space.passes_session_key)).enter

      player = world::Player.for(username)
      @map = place(player)
      @dm_lock = world::DmLock.acquire(username, browser_secret) unless claimed_user
      @dm_lock ||= world::DmLock.for(username)

      stream_from self.class.room_stream(ChatRoom.space(@map.space_id)), ->(payload) { forward(payload) }
      stream_from self.class.room_stream(ChatRoom.map(@map.chat_id)), ->(payload) { forward(payload) }
      stream_from self.class.user_stream(username), ->(payload) { forward(payload) }
      transmit_rooms
    end

    def history(data)
      room = ChatRoom.parse(data["room"])
      decision = access(room)
      return refuse(data["room"], decision.reason) unless decision.read

      messages, more = world::ChatMessage.page(room, before_id: data["before"].presence&.to_i, since: decision.since)
      transmit({ type: "history", room: room.key, messages: messages.map(&:as_wire), more: more })
    end

    def post(data)
      room = ChatRoom.parse(data["room"])
      decision = access(room)
      return refuse(data["room"], decision.reason || "read only") unless decision.write
      return refuse(room.key, "unknown name") if room.dm? && !known_names([ room.other_key(username.key) ]).any?

      body = data["body"].to_s.strip
      message = world::ChatMessage.create(room_key: room.key, author: player_name, author_key: username.key,
        body: body, mentions: Mentions.keys_in(body, known: method(:known_names)))
      return refuse(room.key, message.errors.full_messages.to_sentence) unless message.persisted?

      world::ChatRead.mark(username.key, room, message.id)
      deliver(room, message)
    end

    def read(data)
      room = ChatRoom.parse(data["room"])
      world::ChatRead.mark(username.key, room, data["id"]) if access(room).read
    end

    # Joining a click-to-call group's thread (the token is only shared with call members).
    def join_call(data)
      token = data["token"].to_s
      return unless ChatRoom.parse("call:#{token}")

      leave_call if @call_token && @call_token != token
      thread = world::CallThread.join(token, username, map: @map)
      @call_token = token
      stream_from self.class.room_stream(thread.room), ->(payload) { forward(payload) }
      transmit({ type: "room", room: summary(thread.room, thread: thread) })
      # Everyone already in the thread refreshes its title ("Call with Alice, Bob").
      ActionCable.server.broadcast(self.class.room_stream(thread.room), { type: "room_changed", room: thread.room.key })
    end

    def leave_call(_data = nil)
      return unless @call_token

      thread = world::CallThread.find_by(token: @call_token)
      stop_stream_from self.class.room_stream(ChatRoom.call(@call_token))
      @call_token = nil
      transmit({ type: "room", room: summary(thread.room, thread: thread) }) if thread
    end

    private

    # The map as +player+ finds it (a world may have several of one: Pali's castles).
    def place(_player) = @map

    def world = self.class.module_parent

    def claimed_user
      return @claimed_user if defined?(@claimed_user)

      @claimed_user = User.claimed(username)
    end

    def player_name = (@player_name ||= world::Player.for(username).username)

    def access(room, thread: nil)
      thread ||= world::CallThread.find_by(token: room.id) if room&.kind == "call"
      ChatAccess.decide(reader: username, room: room, space_id: @map.space_id, map_id: @map.chat_id, call_token: @call_token,
        call_thread: thread, claimed_user: claimed_user, dm_lock: @dm_lock, browser_secret: browser_secret)
    end

    def deliver(room, message)
      payload = { type: "message", message: message.as_wire }
      if room.dm?
        room.participant_keys.each { |key| ActionCable.server.broadcast(self.class.user_stream(Username.new(key)), payload) }
      else
        ActionCable.server.broadcast(self.class.room_stream(room), payload)
      end
    end

    # Every live message passes the same access check as history, so a browser
    # that doesn't hold a name's DM lock never receives its DMs.
    def forward(payload)
      data = payload.is_a?(String) ? JSON.parse(payload) : payload
      if data["type"] == "room_changed"
        room = ChatRoom.parse(data["room"])
        transmit({ type: "room", room: summary(room) }) if room && access(room).read
        return
      end

      room = ChatRoom.parse(data.dig("message", "room"))
      transmit(data) if room.nil? || access(room).read
    end

    def refuse(room_key, reason)
      transmit({ type: "error", room: room_key.to_s, reason: reason.to_s })
    end

    def known_names(keys)
      world::Player.where(username_key: keys).pluck(:username_key) | User.where(username_key: keys).pluck(:username_key)
    end

    def transmit_rooms
      rooms = [ summary(ChatRoom.space(@map.space_id)), summary(ChatRoom.map(@map.chat_id)) ]
      dm_locked = !claimed_user && @dm_lock && !@dm_lock.held_by?(browser_secret)
      rooms += dm_rooms.map { summary(it) } unless dm_locked
      rooms += world::CallThread.for_participant(username).order(updated_at: :desc).limit(MAX_CALL_ROOMS).map { summary(it.room, thread: it) }
      transmit({ type: "rooms", rooms: rooms, dm_locked: dm_locked })
    end

    def dm_rooms
      world::ChatMessage.where("room_key LIKE ? OR room_key LIKE ?", "dm:#{username.key}|%", "dm:%|#{username.key}")
        .group(:room_key).order(Arel.sql("MAX(id) DESC")).pluck(:room_key).filter_map { ChatRoom.parse(it) }
    end

    def summary(room, thread: nil)
      thread ||= world::CallThread.find_by(token: room.id) if room.kind == "call"
      decision = access(room, thread: thread)
      last_read = world::ChatRead.find_by(reader_key: username.key, room_key: room.key)&.last_read_id || 0
      unread = world::ChatMessage.in_room(room).where(id: (last_read + 1)..).where.not(author_key: username.key)
      unread = unread.where(created_at: decision.since..) if decision.since
      last = world::ChatMessage.in_room(room).order(id: :desc).first
      {
        key: room.key, kind: room.kind, title: title(room, thread),
        unread: unread.count, mention: unread.where("mentions @> ?", [ username.key ].to_json).exists?,
        last_id: last&.id, last_at: last&.created_at&.iso8601(3),
        writable: decision.write, archived: room.kind == "call" && !decision.write,
        started_at: thread&.created_at&.iso8601(3)
      }
    end

    def title(room, thread)
      case room.kind
      when "space" then "Everyone"
      when "map" then @map.name
      when "dm" then world::Player.find_by(username_key: room.other_key(username.key))&.username || room.other_key(username.key)
      when "call" then thread ? thread.title(username) : "Call"
      end
    end
  end
end
