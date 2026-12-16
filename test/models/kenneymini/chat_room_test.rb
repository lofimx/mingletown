require "test_helper"

class Kenneymini::ChatRoomTest < ActiveSupport::TestCase
  Room = Kenneymini::ChatRoom
  TOKEN = "0b6f8e2a-1c3d-4e5f-8a9b-0c1d2e3f4a5b".freeze

  test "round-trips every kind through its key" do
    [ Room.space(7), Room.map(12), Room.dm("Bob", "alice"), Room.call(TOKEN) ].each do |room|
      assert_equal room, Room.parse(room.key)
    end
  end

  test "DM keys are case-insensitive and order-independent" do
    assert_equal "dm:alice|bob", Room.dm("Bob", "ALICE").key
    assert_equal Room.dm("alice", "bob"), Room.dm("BOB", "Alice")
  end

  test "knows a DM's participants and the other person" do
    room = Room.dm("alice", "bob")
    assert_equal %w[ alice bob ], room.participant_keys
    assert_equal "bob", room.other_key("alice")
  end

  test "rejects malformed keys" do
    [ nil, "", "lobby", "world", "space:", "space:x", "map:", "map:plaza", "map:12x", "dm:alice", "dm:alice|alice", "dm:a|bob", "call:nope" ].each do |key|
      assert_nil Room.parse(key), key.inspect
    end
  end
end
