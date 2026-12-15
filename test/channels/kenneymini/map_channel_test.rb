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
    roster = transmissions.last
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

  test "an unknown map is rejected" do
    subscribe map_id: 0
    assert subscription.rejected?
  end
end
