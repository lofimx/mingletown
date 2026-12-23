require "test_helper"

class Kenneymini::PlayerTest < ActiveSupport::TestCase
  test "uses the km_ table prefix" do
    assert_equal "km_players", Kenneymini::Player.table_name
    assert_equal "km_maps", Kenneymini::Map.table_name
  end

  test "a profile is keyed by name, so it is shared by whoever uses that name" do
    first = Kenneymini::Player.for(username("Ivy"))
    first.update!(character: "character-robot")
    assert_equal "character-robot", Kenneymini::Player.for(username("IVY")).character
  end

  test "only Mini Characters are valid" do
    player = Kenneymini::Player.for(username("Jo"))
    assert_not player.update(character: "character-dragon")
    assert player.update(character: "character-knight")
  end

  test "entering a map places a new player at its spawn" do
    player = Kenneymini::Player.for(username("Kim"))
    player.enter(plaza)
    assert_equal [ 9.0, 9.0 ], [ player.x, player.z ]
  end

  test "re-entering the same map keeps the last position" do
    player = Kenneymini::Player.for(username("Kim"))
    player.enter(plaza)
    player.move_to(x: 5.5, z: 10.0, facing: 1.0, on: player.map)
    player.reload.enter(plaza)
    assert_equal [ 5.5, 10.0 ], [ player.x, player.z ]
  end

  test "entering at an arrival point overrides the last position" do
    player = Kenneymini::Player.for(username("Kim"))
    player.enter(plaza)
    player.enter(meeting_room, at: { "x" => 5, "z" => 6 })
    assert_equal [ meeting_room.id, 5.0, 6.0 ], [ player.map_id, player.x, player.z ]
  end

  test "an arrival point outside the map (it was made smaller) means arriving at the spawn" do
    player = Kenneymini::Player.for(username("Kim"))
    player.enter(meeting_room, at: { "x" => 40, "z" => 6 })
    assert_equal [ meeting_room.spawn["x"].to_f, meeting_room.spawn["z"].to_f ], [ player.x, player.z ]
  end
end
