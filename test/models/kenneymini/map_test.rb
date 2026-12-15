require "test_helper"

class Kenneymini::MapTest < ActiveSupport::TestCase
  test "capacity counts other occupants only" do
    room = meeting_room
    room.update!(capacity: 1)
    zed = username("Zed")
    assert_not room.full_for?(zed)

    Presence.claim(zed, token: "z")
    Presence.locate(zed, "z", world: "kenneymini", location: room.location)
    assert_not room.full_for?(zed), "you don't count against yourself"
    assert room.full_for?(username("Amy"))
  end

  test "no capacity means unlimited" do
    assert_not plaza.full_for?(username("Amy"))
  end

  test "finds the portal leading to another map" do
    assert_equal "Meeting Room", plaza.portal_to(meeting_room)["label"]
    assert_nil meeting_room.portal_to(meeting_room)
  end

  test "only known video modes are allowed" do
    assert_not plaza.update(video_mode: "telepathy")
  end
end
