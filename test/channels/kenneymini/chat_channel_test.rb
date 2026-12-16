require "test_helper"

class Kenneymini::ChatChannelTest < ActionCable::Channel::TestCase
  tests Kenneymini::ChatChannel

  Room = Kenneymini::ChatRoom
  TOKEN = "0b6f8e2a-1c3d-4e5f-8a9b-0c1d2e3f4a5b".freeze

  setup do
    plaza
    %w[ Alice Bob Carol ].each { |n| Kenneymini::Player.for(username(n)) }
  end

  def connect_as(name, secret: "#{name}-browser")
    stub_connection username: username(name), presence_token: "t", browser_secret: secret
    subscribe map_id: plaza.id
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  def space_key = "space:#{town.id}"

  test "subscribing lists the space and map rooms and streams them" do
    connect_as "Alice"
    assert subscription.confirmed?
    assert_has_stream "kenneymini:chat:#{space_key}"
    assert_has_stream "kenneymini:chat:map:#{plaza.id}"
    assert_equal [ space_key, "map:#{plaza.id}" ], last("rooms")["rooms"].map { it["key"] }.first(2)
    assert_equal "Everyone", last("rooms")["rooms"].first["title"]
  end

  test "posting to the space room broadcasts the message, with known @mentions only" do
    connect_as "Alice"
    assert_broadcasts("kenneymini:chat:#{space_key}", 1) { perform :post, room: space_key, body: "hi @bob and @ghost" }
    message = Kenneymini::ChatMessage.last
    assert_equal [ "Alice", "hi @bob and @ghost", [ "bob" ] ], [ message.author, message.body, message.mentions ]
  end

  test "map rooms are only for your current map" do
    connect_as "Alice"
    perform :post, room: "map:#{meeting_room.id}", body: "hello"
    assert_equal "not on this map", last("error")["reason"]
    assert_equal 0, Kenneymini::ChatMessage.count
  end

  test "history returns the latest page, oldest first, and pages back" do
    Kenneymini::ChatMessage::PAGE.+(3).times { |i| Kenneymini::ChatMessage.create!(room_key: space_key, author: "Bob", author_key: "bob", body: "m#{i}") }
    connect_as "Alice"
    perform :history, room: space_key
    page = last("history")
    assert page["more"]
    assert_equal "m3", page["messages"].first["body"]
    perform :history, room: space_key, before: page["messages"].first["id"]
    assert_equal %w[ m0 m1 m2 ], last("history")["messages"].map { it["body"] }
  end

  test "DMs reach both people's streams and can be started with anyone known" do
    connect_as "Alice"
    assert_broadcasts("kenneymini:chat:user:bob", 1) do
      assert_broadcasts("kenneymini:chat:user:alice", 1) do
        perform :post, room: Room.dm("alice", "bob").key, body: "psst"
      end
    end
    perform :post, room: Room.dm("alice", "nobody").key, body: "hello?"
    assert_equal "unknown name", last("error")["reason"]
  end

  test "you can't read someone else's DMs" do
    Kenneymini::ChatMessage.create!(room_key: Room.dm("bob", "carol").key, author: "Bob", author_key: "bob", body: "secret")
    connect_as "Alice"
    perform :history, room: Room.dm("bob", "carol").key
    assert_equal "not your conversation", last("error")["reason"]
  end

  test "an unclaimed name's DMs are locked to the first browser that used them" do
    connect_as "Alice", secret: "first-browser" # takes the lock
    perform :post, room: Room.dm("alice", "bob").key, body: "mine"
    unsubscribe

    connect_as "Alice", secret: "second-browser"
    assert last("rooms")["dm_locked"]
    perform :history, room: Room.dm("alice", "bob").key
    assert_equal "locked", last("error")["reason"]
  end

  # The channel harness doesn't deliver broadcasts, so exercise the stream callback directly.
  test "live DMs are not forwarded to a browser that doesn't hold the lock" do
    Kenneymini::DmLock.acquire(username("Alice"), "first-browser")
    connect_as "Alice", secret: "second-browser"
    dm = Kenneymini::ChatMessage.create!(room_key: Room.dm("alice", "bob").key, author: "Bob", author_key: "bob", body: "hi")
    world = Kenneymini::ChatMessage.create!(room_key: space_key, author: "Bob", author_key: "bob", body: "all")

    before = transmissions.size
    subscription.send(:forward, { type: "message", message: dm.as_wire }.to_json)
    assert_equal before, transmissions.size, "DM blocked"
    subscription.send(:forward, { type: "message", message: world.as_wire }.to_json)
    assert_equal "all", transmissions.last.dig("message", "body"), "space message forwarded"
  end

  test "unread counts and mentions in the room list" do
    Kenneymini::ChatMessage.create!(room_key: space_key, author: "Bob", author_key: "bob", body: "one")
    Kenneymini::ChatMessage.create!(room_key: space_key, author: "Bob", author_key: "bob", body: "hey @alice", mentions: [ "alice" ])
    connect_as "Alice"
    world = last("rooms")["rooms"].first
    assert_equal [ 2, true ], [ world["unread"], world["mention"] ]

    perform :read, room: space_key, id: world["last_id"]
    unsubscribe
    connect_as "Alice"
    assert_equal [ 0, false ], last("rooms")["rooms"].first.values_at("unread", "mention")
  end

  test "call threads: join to post, leave to archive (read-only), outsiders can't read" do
    connect_as "Alice"
    perform :join_call, token: TOKEN
    assert_has_stream "kenneymini:chat:call:#{TOKEN}"
    perform :post, room: "call:#{TOKEN}", body: "on the call"
    assert_equal 1, Kenneymini::ChatMessage.where(room_key: "call:#{TOKEN}").count

    perform :leave_call
    room = last("room")["room"]
    assert room["archived"]
    perform :post, room: "call:#{TOKEN}", body: "too late"
    assert_equal "archived", last("error")["reason"]
    perform :history, room: "call:#{TOKEN}"
    assert_equal [ "on the call" ], last("history")["messages"].map { it["body"] }
    unsubscribe

    connect_as "Carol"
    perform :history, room: "call:#{TOKEN}"
    assert_equal "not in this call", last("error")["reason"]
  end

  test "joining a call thread tells existing participants to refresh its title" do
    Kenneymini::CallThread.join(TOKEN, username("Bob"), map: plaza)
    connect_as "Alice"
    assert_broadcast_on("kenneymini:chat:call:#{TOKEN}", type: "room_changed", room: "call:#{TOKEN}") do
      perform :join_call, token: TOKEN
    end
    assert_equal "Call with Bob", last("room")["room"]["title"]

    subscription.send(:forward, { type: "room_changed", room: "call:#{TOKEN}" }.to_json)
    assert_equal "call:#{TOKEN}", transmissions.last.dig("room", "key")
  end

  test "an unknown map is rejected" do
    stub_connection username: username("Alice"), presence_token: "t", browser_secret: "s"
    subscribe map_id: 0
    assert subscription.rejected?
  end

  test "a deleted map's room can't be joined, so it's a read-only archive" do
    meeting_room.update_columns(deleted_at: Time.current)
    stub_connection username: username("Alice"), presence_token: "t", browser_secret: "b"
    subscribe map_id: meeting_room.id
    assert subscription.rejected?
  end

  test "a private space's chat is only for those who may enter it, and each space has its own room" do
    club = make_space("club", visibility: "private")
    stub_connection username: username("Alice"), presence_token: "t", browser_secret: "b"
    subscribe map_id: club.home_map.id
    assert subscription.rejected?

    club.grant("Owner", "moderator")
    stub_connection username: username("Owner"), presence_token: "t", browser_secret: "b"
    subscribe map_id: club.home_map.id
    assert subscription.confirmed?
    assert_has_stream "kenneymini:chat:space:#{club.id}"
    perform :history, room: space_key
    assert_equal "not in this space", last("error")["reason"]
  end
end
