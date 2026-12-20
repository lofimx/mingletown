require "test_helper"

class Kenneymini::Editor::MapsTest < ActionDispatch::IntegrationTest
  include ActionCable::TestHelper

  setup do
    plaza
    meeting_room
    @mod = User.create!(username: "Mod", password: "hunter2hunter2")
    Kenneymini::Moderator.grant!(@mod)
  end

  def log_in_moderator = log_in("Mod", password: "hunter2hunter2")

  def save(map, data: map.map_data, lock_version: map.lock_version, **extra)
    patch kenneymini_space_editor_map_path(town, map), params: { map_data: data, lock_version: lock_version, map: { name: map.name, video_mode: map.video_mode, capacity: map.capacity } }.merge(extra), as: :json
  end

  test "the editor is a 404 for anyone but a moderator logged in with their password" do
    get kenneymini_space_editor_root_path(town)
    assert_redirected_to root_path # not logged in at all

    log_in "Pat" # unclaimed
    get kenneymini_space_editor_root_path(town)
    assert_response :not_found

    delete session_path
    User.create!(username: "Admin", password: "hunter2hunter2", admin: true)
    log_in "Admin", password: "hunter2hunter2"
    get kenneymini_space_editor_root_path(town)
    assert_response :not_found, "admins aren't moderators"
    patch kenneymini_space_editor_map_path(town, plaza), params: { map_data: plaza.map_data }, as: :json
    assert_response :not_found
  end

  test "moderators see live and deleted maps, and get editor links in the world menu" do
    meeting_room.update_columns(deleted_at: 1.hour.ago)
    log_in_moderator
    get kenneymini_space_editor_root_path(town)
    assert_response :success
    assert_select "[data-map=plaza]", text: /Plaza/
    assert_select "h2", text: "Deleted maps"
    assert_select "[data-map=meeting-room] button", text: "Restore"
    assert_select "[data-map=plaza] button", { text: "Delete", count: 0 }, "the home map can't be deleted"

    Kenneymini::Player.for(username("Mod")).update!(character: "character-knight")
    get kenneymini_space_map_path(town, plaza)
    assert_select "#km-menu a[href=?]", edit_kenneymini_space_editor_map_path(town, plaza), text: "Edit this map"
  end

  test "players don't get editor links" do
    log_in "Pat"
    Kenneymini::Player.for(username("Pat")).update!(character: "character-knight")
    get kenneymini_space_map_path(town, plaza)
    assert_select "#km-menu a", { text: "Edit this map", count: 0 }
  end

  test "creating a map starts with an empty floor and opens the editor" do
    log_in_moderator
    post kenneymini_space_editor_maps_path(town), params: { map: { name: "Garden", slug: "Garden", video_mode: "proximity", capacity: "" }, width: 6, height: 5 }
    map = Kenneymini::Map.find_by!(slug: "garden")
    assert_redirected_to edit_kenneymini_space_editor_map_path(town, map)
    assert_equal [ 6, 5, 30 ], [ map.map_data["width"], map.map_data["height"], map.map_data["ground"].size ]
    assert_nil map.capacity
    assert Kenneymini::MapValidator.call(map.map_data, destinations: {}).ok?

    get edit_kenneymini_space_editor_map_path(town, map)
    assert_select "#km-editor-data"
  end

  test "creating rejects bad sizes and taken slugs" do
    log_in_moderator
    post kenneymini_space_editor_maps_path(town), params: { map: { name: "Huge", slug: "huge", video_mode: "explicit" }, width: 200, height: 5 }
    assert_response :unprocessable_content
    post kenneymini_space_editor_maps_path(town), params: { map: { name: "Plaza 2", slug: "plaza", video_mode: "explicit" }, width: 8, height: 8 }
    assert_response :unprocessable_content
    assert_select ".km-errors", text: /Slug has already been taken/
  end

  test "saving validates, bumps the lock version and tells visitors to reload" do
    log_in_moderator
    data = plaza.map_data.deep_dup
    data["objects"] << { "pack" => "forest", "model" => "plant", "x" => 9, "z" => 10 }
    assert_broadcast_on(plaza.stream, { type: "map_updated" }) { save(plaza, data: data) }
    assert_response :success
    assert_equal plaza.reload.lock_version, response.parsed_body["lock_version"]
    assert_equal({ "pack" => "forest", "model" => "plant", "x" => 9, "z" => 10, "rot" => 0, "blocks" => false }, plaza.map_data["objects"].last)

    save(plaza, data: data.merge("width" => 2))
    assert_response :unprocessable_content
    assert response.parsed_body["errors"].any?

    patch kenneymini_space_editor_map_path(town, plaza), params: { map_data: "lots", lock_version: plaza.lock_version }, as: :json
    assert_response :unprocessable_content
  end

  test "a stale save is refused with 409 unless overwriting" do
    log_in_moderator
    stale = plaza.lock_version
    moved = plaza.map_data.merge("spawn" => { "x" => 8, "z" => 9 })
    save(plaza, data: moved) # someone else's save
    assert_response :success

    save(plaza, lock_version: stale)
    assert_response :conflict
    assert_equal [ "Someone else saved this map since you opened it." ], response.parsed_body["errors"]
    assert_equal plaza.reload.lock_version, response.parsed_body["lock_version"]

    save(plaza, lock_version: stale, overwrite: true)
    assert_response :success
  end

  test "settings save with the map: name, video mode and capacity (but not the slug)" do
    log_in_moderator
    patch kenneymini_space_editor_map_path(town, meeting_room), params: { map_data: meeting_room.map_data, lock_version: meeting_room.lock_version,
                                                              map: { name: "Board Room", video_mode: "proximity", capacity: "", slug: "hacked" } }, as: :json
    assert_response :success
    meeting_room.reload
    assert_equal [ "Board Room", "proximity", nil, "meeting-room" ], [ meeting_room.name, meeting_room.video_mode, meeting_room.capacity, meeting_room.slug ]
  end

  test "deleting is soft: visitors are sent away, players can't enter, and restore brings it back" do
    log_in_moderator
    assert_broadcast_on(meeting_room.stream, { type: "map_deleted", to: "plaza" }) { delete kenneymini_space_editor_map_path(town, meeting_room) }
    assert_redirected_to kenneymini_space_editor_root_path(town)
    assert meeting_room.reload.deleted?

    Kenneymini::Player.for(username("Mod")).update!(character: "character-knight", map: meeting_room)
    get kenneymini_space_map_path(town, meeting_room)
    assert_redirected_to kenneymini_space_map_path(town, plaza)
    get kenneymini_space_path(town)
    assert_redirected_to kenneymini_space_map_path(town, plaza), "your last map is gone: go to the home map"
    get kenneymini_space_map_path(town, meeting_room, format: :json)
    assert_response :not_found
    get kenneymini_space_map_path(town, plaza, format: :json)
    assert_not_includes response.parsed_body["map_data"]["portals"].pluck("to"), "meeting-room", "portals to deleted maps are hidden"

    post restore_kenneymini_space_editor_map_path(town, meeting_room)
    assert_not meeting_room.reload.deleted?
  end

  test "the home map can't be deleted" do
    log_in_moderator
    delete kenneymini_space_editor_map_path(town, plaza)
    assert_redirected_to kenneymini_space_editor_root_path(town)
    assert_equal "Plaza is Kenney Mini Town's home map, so it can't be deleted.", flash[:alert]
    assert_not plaza.reload.deleted?
  end

  test "portals can only lead to other live maps" do
    log_in_moderator
    data = meeting_room.map_data.deep_dup
    data["portals"].first["to"] = "meeting-room"
    save(meeting_room, data: data)
    assert_response :unprocessable_content
  end
end
