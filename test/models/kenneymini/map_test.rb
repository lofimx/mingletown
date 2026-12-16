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

class Kenneymini::MapSoftDeleteTest < ActiveSupport::TestCase
  test "soft delete hides a map from players and portals, and restore brings both back" do
    room = meeting_room
    assert_equal [ "meeting-room" ], plaza.visible_portals.map { it["to"] }

    room.soft_delete!
    assert room.deleted?
    assert_not_includes Kenneymini::Map.live, room
    assert_includes Kenneymini::Map.deleted, room
    assert_empty plaza.visible_portals
    assert_equal [ "meeting-room" ], plaza.portals.map { it["to"] }, "the portal is kept for a restore"
    assert_empty plaza.player_map_data["portals"]

    room.restore!
    assert_equal [ "meeting-room" ], plaza.reload.visible_portals.map { it["to"] }
  end

  test "the default map can't be deleted" do
    assert_raises(ActiveRecord::RecordNotDestroyed) { plaza.soft_delete! }
    assert_not plaza.reload.deleted?
  end

  test "the default map is a live one" do
    meeting_room
    assert_equal "plaza", Kenneymini::Map.default.slug
  end

  test "deleted slugs stay reserved" do
    meeting_room.update_columns(deleted_at: Time.current)
    assert_not Kenneymini::Map.new(name: "Again", slug: "meeting-room", video_mode: "room").valid?
  end

  test "seeding never overwrites an edited map" do
    plaza.update!(name: "Town Square")
    Kenneymini::SeedMap.seed!
    assert_equal "Town Square", plaza.reload.name
  end
end
