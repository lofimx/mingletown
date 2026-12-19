require "test_helper"

class Kenneymini::MapChannelTest < ActionCable::Channel::TestCase
  tests Kenneymini::MapChannel

  setup do
    @map = plaza
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    Kenneymini::Player.for(@name).update!(character: "character-robot")
    stub_connection username: @name, presence_token: "t1"
  end

  test "subscribing streams the map, sends the roster and announces the player" do
    assert_broadcasts(@map.stream, 1) { subscribe map_id: @map.id }
    assert subscription.confirmed?
    assert_has_stream @map.stream
    roster = transmissions.find { it["type"] == "roster" }
    assert_equal "roster", roster["type"]
    assert_equal [ "Rae" ], roster["players"].map { |p| p["username"] }
  end

  test "moves are saved and broadcast" do
    subscribe map_id: @map.id
    assert_broadcast_on(@map.stream, type: "player_moved", username: "Rae", x: 10.0, z: 9.0, facing: 1.5) do
      perform :move, x: 10, z: 9, facing: 1.5
    end
    assert_equal [ 10.0, 9.0 ], Kenneymini::Player.for(@name).then { [ it.x, it.z ] }
  end

  test "moves outside the map are ignored" do
    subscribe map_id: @map.id
    assert_no_broadcasts(@map.stream) { perform :move, x: 500, z: 9, facing: 0 }
  end

  test "unsubscribing announces the departure" do
    subscribe map_id: @map.id
    assert_broadcast_on(@map.stream, type: "player_left", username: "Rae") { unsubscribe }
  end

  test "a heartbeat after a takeover evicts the old session" do
    subscribe map_id: @map.id
    Presence.claim(@name, token: "t2", force: true)
    perform :heartbeat
    assert_equal "evicted", transmissions.last["type"]
  end

  test "signals are relayed only to their recipient's signal stream" do
    bob = username("Bob")
    Presence.claim(bob, token: "b")
    Presence.locate(bob, "b", world: "kenneymini", location: @map.location)
    subscribe map_id: @map.id

    assert_broadcast_on(Kenneymini::MapChannel.signal_stream(bob),
        type: "signal", from: "Rae", signal_type: "offer", payload: { "sdp" => "x" }) do
      assert_no_broadcasts(@map.stream) do
        perform :signal, to: "bob", signal_type: "offer", payload: { sdp: "x" }
      end
    end
  end

  test "signals to someone not on this map, or of unknown types, are dropped" do
    bob = username("Bob")
    Presence.claim(bob, token: "b")
    subscribe map_id: @map.id
    stream = Kenneymini::MapChannel.signal_stream(bob)

    assert_no_broadcasts(stream) { perform :signal, to: "bob", signal_type: "offer", payload: {} }
    Presence.locate(bob, "b", world: "kenneymini", location: @map.location)
    assert_no_broadcasts(stream) { perform :signal, to: "bob", signal_type: "steal_cookies", payload: {} }
  end

  test "the subscriber streams its own signals" do
    subscribe map_id: @map.id
    assert_has_stream Kenneymini::MapChannel.signal_stream(@name)
  end

  test "call lines are broadcast to the map, sanitised and capped" do
    subscribe map_id: @map.id
    lines = Array.new(12) { |i| { from: "Rae", to: "p#{i}", extra: "x" } } + [ "junk" ]
    assert_broadcast_on(@map.stream, type: "call_lines", username: "Rae",
        lines: Array.new(10) { |i| { from: "Rae", to: "p#{i}" } }) do
      perform :call_lines, lines: lines
    end
  end

  test "a full map rejects new subscribers" do
    room = meeting_room
    room.update!(capacity: 1)
    other = username("Zed")
    Presence.claim(other, token: "z")
    Presence.locate(other, "z", world: "kenneymini", location: room.location)

    subscribe map_id: room.id
    assert subscription.rejected?
  end

  test "actions on a rejected subscription are ignored" do
    subscribe map_id: 0
    # The test harness refuses perform on a rejected subscription; real clients don't.
    assert_nothing_raised do
      subscription.move("x" => 1, "z" => 1, "facing" => 0)
      subscription.signal("to" => "bob", "signal_type" => "offer", "payload" => {})
      subscription.call_lines("lines" => [])
    end
  end

  test "an unknown map is rejected" do
    subscribe map_id: 0
    assert subscription.rejected?
  end

  test "deleted maps reject subscriptions" do
    room = meeting_room
    room.update_columns(deleted_at: Time.current)
    subscribe map_id: room.id
    assert subscription.rejected?
  end

  test "private spaces turn away outsiders, and tell people when they may no longer be there" do
    club = make_space("club", visibility: "private")
    subscribe map_id: club.home_map.id
    assert subscription.rejected?

    club.update!(visibility: "public")
    subscribe map_id: club.home_map.id
    assert subscription.confirmed?
    assert_has_stream club.access_stream

    # The channel harness doesn't deliver broadcasts, so run the stream callback's work directly.
    subscription.send(:recheck_access)
    assert_not_equal "space_closed", transmissions.last["type"], "still allowed"
    club.update!(visibility: "private")
    subscription.send(:recheck_access)
    assert_equal "space_closed", transmissions.last["type"]
  end
end
