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
end
