require "test_helper"

class Kenneytiny::Editor::MapsTest < ActionDispatch::IntegrationTest
  include ActionCable::TestHelper

  setup do
    town_square
    dungeon
    @mod = User.create!(username: "Mod", password: "hunter2hunter2")
    Kenneytiny::Moderator.grant!(@mod)
  end

  def log_in_moderator = log_in("Mod", password: "hunter2hunter2")

  def save(map, data: map.map_data, lock_version: map.lock_version, **extra)
    patch kenneytiny_space_editor_map_path(tiny_town, map), params: { map_data: data, lock_version: lock_version, map: { name: map.name, video_mode: map.video_mode, capacity: map.capacity } }.merge(extra), as: :json
  end

  test "the editor is a 404 for anyone but a moderator logged in with their password" do
    get kenneytiny_space_editor_root_path(tiny_town)
    assert_redirected_to root_path # not logged in at all

    log_in "Pat" # unclaimed
    get kenneytiny_space_editor_root_path(tiny_town)
    assert_response :not_found

    delete session_path
    User.create!(username: "Admin", password: "hunter2hunter2", admin: true)
    log_in "Admin", password: "hunter2hunter2"
    get kenneytiny_space_editor_root_path(tiny_town)
    assert_response :not_found, "admins aren't moderators"
    patch kenneytiny_space_editor_map_path(tiny_town, town_square), params: { map_data: town_square.map_data }, as: :json
    assert_response :not_found
  end

  test "moderators see live and deleted maps, and get editor links in the world menu" do
    dungeon.update_columns(deleted_at: 1.hour.ago)
    log_in_moderator
    get kenneytiny_space_editor_root_path(tiny_town)
    assert_response :success
    assert_select "[data-map=town-square]", text: /Town Square/
    assert_select "h2", text: "Deleted maps"
    assert_select "[data-map=dungeon] button", text: "Restore"
    assert_select "[data-map=town-square] button", { text: "Delete", count: 0 }, "the home map can't be deleted"

    Kenneytiny::Player.for(username("Mod")).update!(character: "knight")
    get kenneytiny_space_map_path(tiny_town, town_square)
    assert_select "#kt-menu a[href=?]", edit_kenneytiny_space_editor_map_path(tiny_town, town_square), text: "Edit this map"
  end

  test "players don't get editor links" do
    log_in "Pat"
    Kenneytiny::Player.for(username("Pat")).update!(character: "knight")
    get kenneytiny_space_map_path(tiny_town, town_square)
    assert_select "#kt-menu a", { text: "Edit this map", count: 0 }
  end

  test "creating a map starts all grass and opens the editor" do
    log_in_moderator
    post kenneytiny_space_editor_maps_path(tiny_town), params: { map: { name: "Garden", slug: "Garden", video_mode: "proximity", capacity: "" }, width: 6, height: 5 }
    map = Kenneytiny::Map.find_by!(slug: "garden")
    assert_redirected_to edit_kenneytiny_space_editor_map_path(tiny_town, map)
    assert_equal [ 6, 5, 30 ], [ map.map_data["width"], map.map_data["height"], map.map_data["ground"].size ]
    assert_equal [ "town:0" ], map.map_data["ground"].pluck("tile").uniq
    assert_nil map.capacity
    assert Kenneytiny::MapValidator.call(map.map_data, destinations: {}).ok?

    get edit_kenneytiny_space_editor_map_path(tiny_town, map)
    assert_select "#kt-editor-data"
  end

  test "creating rejects bad sizes and taken slugs" do
    log_in_moderator
    post kenneytiny_space_editor_maps_path(tiny_town), params: { map: { name: "Huge", slug: "huge", video_mode: "explicit" }, width: 200, height: 5 }
    assert_response :unprocessable_content
    post kenneytiny_space_editor_maps_path(tiny_town), params: { map: { name: "Square 2", slug: "town-square", video_mode: "explicit" }, width: 8, height: 8 }
    assert_response :unprocessable_content
    assert_select ".kt-errors", text: /Slug has already been taken/
  end

  test "saving validates, bumps the lock version and tells visitors to reload" do
    log_in_moderator
    data = town_square.map_data.deep_dup
    data["objects"] << { "tile" => "town:29", "x" => 1, "z" => 1 }
    assert_broadcast_on(town_square.stream, { type: "map_updated" }) { save(town_square, data: data) }
    assert_response :success
    assert_equal town_square.reload.lock_version, response.parsed_body["lock_version"]
    assert_equal({ "tile" => "town:29", "x" => 1, "z" => 1, "blocks" => false, "layer" => "flat" }, town_square.map_data["objects"].last,
                 "mushrooms don't block, and lie flat, by default")

    save(town_square, data: data.merge("width" => 2))
    assert_response :unprocessable_content
    assert response.parsed_body["errors"].any?

    patch kenneytiny_space_editor_map_path(tiny_town, town_square), params: { map_data: "lots", lock_version: town_square.lock_version }, as: :json
    assert_response :unprocessable_content
  end

  test "a stale save is refused with 409 unless overwriting" do
    log_in_moderator
    stale = town_square.lock_version
    save(town_square, map: { name: "The Square", video_mode: "explicit" }) # someone else's save
    assert_response :success

    save(town_square, lock_version: stale)
    assert_response :conflict
    assert_equal [ "Someone else saved this map since you opened it." ], response.parsed_body["errors"]
    assert_equal town_square.reload.lock_version, response.parsed_body["lock_version"]

    save(town_square, lock_version: stale, overwrite: true)
    assert_response :success
  end

  test "settings save with the map: name, video mode and capacity (but not the slug)" do
    log_in_moderator
    patch kenneytiny_space_editor_map_path(tiny_town, dungeon), params: { map_data: dungeon.map_data, lock_version: dungeon.lock_version,
                                                              map: { name: "Crypt", video_mode: "room", capacity: "", slug: "hacked" } }, as: :json
    assert_response :success
    dungeon.reload
    assert_equal [ "Crypt", "room", nil, "dungeon" ], [ dungeon.name, dungeon.video_mode, dungeon.capacity, dungeon.slug ]
  end

  test "deleting is soft: visitors are sent away, players can't enter, and restore brings it back" do
    log_in_moderator
    assert_broadcast_on(dungeon.stream, { type: "map_deleted", to: "town-square" }) { delete kenneytiny_space_editor_map_path(tiny_town, dungeon) }
    assert_redirected_to kenneytiny_space_editor_root_path(tiny_town)
    assert dungeon.reload.deleted?

    Kenneytiny::Player.for(username("Mod")).update!(character: "knight", map: dungeon)
    get kenneytiny_space_map_path(tiny_town, dungeon)
    assert_redirected_to kenneytiny_space_map_path(tiny_town, town_square)
    get kenneytiny_space_path(tiny_town)
    assert_redirected_to kenneytiny_space_map_path(tiny_town, town_square), "your last map is gone: go to the home map"
    get kenneytiny_space_map_path(tiny_town, dungeon, format: :json)
    assert_response :not_found
    get kenneytiny_space_map_path(tiny_town, town_square, format: :json)
    assert_not_includes response.parsed_body["map_data"]["portals"].pluck("to"), "dungeon", "portals to deleted maps are hidden"

    post restore_kenneytiny_space_editor_map_path(tiny_town, dungeon)
    assert_not dungeon.reload.deleted?
  end

  test "the home map can't be deleted" do
    log_in_moderator
    delete kenneytiny_space_editor_map_path(tiny_town, town_square)
    assert_redirected_to kenneytiny_space_editor_root_path(tiny_town)
    assert_equal "Town Square is Kenney Tiny Town's home map, so it can't be deleted.", flash[:alert]
    assert_not town_square.reload.deleted?
  end

  test "every tile must be on a sheet, but any tile may be ground (the catalogue's layers are only the editor's defaults)" do
    log_in_moderator
    data = dungeon.map_data.deep_dup
    data["objects"] << { "tile" => "town:999", "x" => 1, "z" => 1 }
    save(dungeon, data: data)
    assert_response :unprocessable_content
    assert_match "unknown tile", response.parsed_body["errors"].join

    data = dungeon.map_data.deep_dup
    data["ground"].first["tile"] = "town:16" # a tree, as ground
    save(dungeon, data: data)
    assert_response :success
  end

  test "the editor page embeds the map, the other maps and the whole catalogue" do
    log_in_moderator
    get edit_kenneytiny_space_editor_map_path(tiny_town, dungeon)
    editor = JSON.parse(css_select("#kt-editor-data").first.text)
    assert_equal %w[ cottage shop town-square ], editor["destinations"].pluck("slug").sort
    assert_equal Kenneytiny::Tile::PACKS.keys.map(&:to_s), editor.dig("catalogue", "packs").pluck("key")
    assert_equal "/kenneytiny/assets", editor.dig("urls", "assets")
  end

  test "portals can only lead to other live maps" do
    log_in_moderator
    data = dungeon.map_data.deep_dup
    data["portals"].first["to"] = "dungeon"
    save(dungeon, data: data)
    assert_response :unprocessable_content
  end
end
