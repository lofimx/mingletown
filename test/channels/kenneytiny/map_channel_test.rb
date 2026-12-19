require "test_helper"

class Kenneytiny::MapChannelTest < ActionCable::Channel::TestCase
  tests Kenneytiny::MapChannel

  setup do
    @map = town_square
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    Kenneytiny::Player.for(@name).update!(character: "wizard")
    stub_connection username: @name, presence_token: "t1"
  end

  test "subscribing streams the map, sends the roster and announces the player" do
    assert_broadcasts(@map.stream, 1) { subscribe map_id: @map.id }
    assert subscription.confirmed?
    assert_has_stream @map.stream
    roster = transmissions.find { it["type"] == "roster" }
    assert_equal "roster", roster["type"]
    assert_equal [ [ "Rae", "wizard" ] ], roster["players"].map { [ it["username"], it["character"] ] }
  end

  test "presence is located in Kenney Tiny" do
    subscribe map_id: @map.id
    assert_equal [ @name.key ], Presence.online_keys(world: "kenneytiny", location: @map.location)
    assert_empty Presence.online_keys(world: "kenneymini", location: @map.location)
  end

  test "an unknown map is rejected" do
    subscribe map_id: 0
    assert subscription.rejected?
  end

  test "a player without a character is rejected" do
    Kenneytiny::Player.for(@name).update!(character: nil)
    subscribe map_id: @map.id
    assert subscription.rejected?
  end

  test "moves are saved and broadcast" do
    subscribe map_id: @map.id
    assert_broadcast_on(@map.stream, type: "player_moved", username: "Rae", x: 4.0, z: 3.5, facing: 1.0) do
      perform :move, x: 4, z: 3.5, facing: 1
    end
    assert_equal [ 4.0, 3.5 ], Kenneytiny::Player.for(@name).then { [ it.x, it.z ] }
  end

  test "moves outside the map, or that aren't numbers, are ignored" do
    subscribe map_id: @map.id
    assert_no_broadcasts(@map.stream) do
      perform :move, x: 500, z: 3, facing: 0
      perform :move, x: "left", z: 3, facing: 0
    end
  end

  test "unsubscribing announces the departure and leaves the map" do
    subscribe map_id: @map.id
    assert_broadcast_on(@map.stream, type: "player_left", username: "Rae") { unsubscribe }
    assert_empty Presence.online_keys(world: "kenneytiny", location: @map.location)
  end

  test "a private space's maps turn away people who can't enter it" do
    space = make_space("hideout", template: "farm", visibility: "private", world: Kenneytiny)
    subscribe map_id: space.home_map.id
    assert subscription.rejected?
  end

  test "deleted maps and full maps are rejected" do
    space = make_space("farmers", template: "farm", world: Kenneytiny)
    space.home_map.update!(capacity: 1)
    Presence.claim(username("Bo"), token: "b1")
    Presence.locate(username("Bo"), "b1", world: "kenneytiny", location: space.home_map.location)
    subscribe map_id: space.home_map.id
    assert subscription.rejected?

    dungeon.update!(deleted_at: Time.current)
    subscribe map_id: dungeon.id
    assert subscription.rejected?
  end

  test "WebRTC signals reach only their recipient on this map, on Kenney Tiny's signal stream" do
    subscribe map_id: @map.id
    bo = username("Bo")
    Presence.claim(bo, token: "b1")
    Presence.locate(bo, "b1", world: "kenneytiny", location: @map.location)
    stream = Kenneytiny::MapChannel.signal_stream(bo)
    assert_equal "kenneytiny:signal:bo", stream
    assert_broadcast_on(stream, type: "signal", from: "Rae", signal_type: "offer", payload: { "sdp" => "x" }) do
      perform :signal, to: "Bo", signal_type: "offer", payload: { sdp: "x" }
    end
    assert_no_broadcasts(Kenneytiny::MapChannel.signal_stream(username("Cy"))) { perform :signal, to: "Cy", signal_type: "offer", payload: {} }
  end

  test "a heartbeat after a takeover evicts the old session" do
    subscribe map_id: @map.id
    Presence.claim(@name, token: "t2", force: true)
    perform :heartbeat
    assert_equal "evicted", transmissions.last["type"]
  end
end
