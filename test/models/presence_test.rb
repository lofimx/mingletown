require "test_helper"

class PresenceTest < ActiveSupport::TestCase
  setup { @hal = username("Hal") }

  test "claiming a free name succeeds" do
    assert Presence.claim(@hal, token: "a")
    assert_not Presence.held_by_other?(@hal, "a")
    assert Presence.held_by_other?(@hal, "b")
  end

  test "another session can't claim a name that is held" do
    Presence.claim(@hal, token: "a")
    assert_not Presence.claim(username("HAL"), token: "b")
  end

  test "the same session can re-claim its own name" do
    Presence.claim(@hal, token: "a")
    assert Presence.claim(@hal, token: "a")
  end

  test "a stale holder no longer locks the name" do
    Presence.claim(@hal, token: "a")
    travel Presence::STALE_AFTER + 1.second do
      assert_not Presence.held_by_other?(@hal, "b")
      assert Presence.claim(@hal, token: "b")
    end
  end

  test "force takes the name over, and the old holder's heartbeat then fails" do
    Presence.claim(@hal, token: "a")
    assert Presence.claim(@hal, token: "b", force: true)
    assert_not Presence.heartbeat(@hal, "a")
    assert Presence.heartbeat(@hal, "b")
  end

  test "release frees the name only for its holder" do
    Presence.claim(@hal, token: "a")
    Presence.release(@hal, "b")
    assert Presence.held_by_other?(@hal, "b")
    Presence.release(@hal, "a")
    assert_not Presence.held_by_other?(@hal, "b")
  end

  test "lists online names by world and location" do
    Presence.claim(@hal, token: "a")
    Presence.locate(@hal, "a", world: "kenneymini", location: "map:1")
    assert_equal [ "hal" ], Presence.online_keys(world: "kenneymini", location: "map:1")
    assert_empty Presence.online_keys(world: "kenneymini", location: "map:2")
  end
end
