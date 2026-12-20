require "test_helper"

class Kenneytiny::MapTest < ActiveSupport::TestCase
  test "the town's home map is Town Square" do
    assert_equal town_square, tiny_town.home_map
    assert town_square.home?
  end

  test "bounds are the map's cells, give or take half a cell" do
    width = town_square.map_data["width"]
    assert town_square.in_bounds?(-0.5, 0)
    assert town_square.in_bounds?(width - 0.5, 0)
    assert_not town_square.in_bounds?(width, 0)
    assert_not town_square.in_bounds?(0, -1)
  end

  test "its presence location and stream are its own, not Kenney Mini's" do
    assert_equal "map:#{town_square.id}", town_square.location
    assert_equal "kenneytiny:map:#{town_square.id}", town_square.stream
  end

  test "finds the portal leading to another map" do
    assert_equal "dungeon", town_square.portal_to(dungeon)["to"]
  end

  test "usables: containers and signs players can use, the top one on each cell, with a sign's text" do
    map = tiny_town.maps.new(map_data: { "objects" => [
      { "tile" => "dungeon:90", "x" => 1, "z" => 1 },
      { "tile" => "town:16", "x" => 2, "z" => 1 },
      { "tile" => "town:83", "x" => 3, "z" => 1, "sign" => { "text" => "Dungeon ↓", "dynamic" => true } },
      { "tile" => "town:107", "x" => 4, "z" => 1 }, { "tile" => "town:130", "x" => 4, "z" => 1 },
      { "tile" => "dungeon:104", "x" => 5, "z" => 1 }
    ] })
    assert_equal [
      { "x" => 1, "z" => 1, "kind" => "chest", "name" => "Chest", "opened" => "dungeon:91" },
      { "x" => 3, "z" => 1, "kind" => "sign", "name" => "Signpost", "text" => "Dungeon ↓", "dynamic" => true },
      { "x" => 4, "z" => 1, "kind" => "barrel", "name" => "Barrel" },
      { "x" => 5, "z" => 1, "kind" => "weapon", "name" => "Sword", "weapon" => "sword" }
    ], map.usables
    assert_equal "barrel", map.usable_at(4, 1)["kind"]
    assert_nil map.usable_at(2, 1)
    assert_equal map.usables, map.player_map_data["usables"]
  end
end
