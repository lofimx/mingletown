require "test_helper"

class Kenneytiny::PlayerTest < ActiveSupport::TestCase
  test "uses the kt_ table prefix" do
    assert_equal "kt_players", Kenneytiny::Player.table_name
    assert_equal "kt_maps", Kenneytiny::Map.table_name
  end

  test "a profile is keyed by name, separately from Kenney Mini's" do
    Kenneytiny::Player.for(username("Ivy")).update!(character: "wizard")
    assert_equal "wizard", Kenneytiny::Player.for(username("IVY")).character
    assert_nil Kenneymini::Player.for(username("Ivy")).character
  end

  test "only Tiny characters are valid" do
    player = Kenneytiny::Player.for(username("Jo"))
    assert_not player.update(character: "character-knight")
    assert player.update(character: "knight")
  end

  test "entering a map places a new player at its spawn" do
    player = Kenneytiny::Player.for(username("Kim"))
    player.enter(town_square)
    assert_equal [ town_square.id, *town_square.spawn.values_at("x", "z").map(&:to_f) ], [ player.map_id, player.x, player.z ]
  end

  test "re-entering the same map keeps the last position" do
    player = Kenneytiny::Player.for(username("Kim"))
    player.enter(town_square)
    player.move_to(x: 5.5, z: 6.0, facing: 1.0, on: player.map)
    player.reload.enter(town_square)
    assert_equal [ 5.5, 6.0 ], [ player.x, player.z ]
  end

  test "entering at an arrival point overrides the last position, unless it's off the map" do
    player = Kenneytiny::Player.for(username("Kim"))
    x, z = dungeon.portals.first.values_at("x", "z")
    player.enter(dungeon, at: { "x" => x, "z" => z })
    assert_equal [ dungeon.id, x.to_f, z.to_f ], [ player.map_id, player.x, player.z ]

    player.enter(town_square, at: { "x" => 999, "z" => 4 })
    assert_equal [ town_square.id, *town_square.spawn.values_at("x", "z").map(&:to_f) ], [ player.map_id, player.x, player.z ]
  end

  test "the wire format names the character" do
    player = Kenneytiny::Player.for(username("Lee"))
    player.update!(character: "ghost")
    player.enter(town_square)
    assert_equal({ username: "Lee", character: "ghost", x: player.x, z: player.z, facing: 0.0, fighting: false, hearts: 5 }, player.as_wire)
  end

  test "an inventory: one of each weapon; the first is held if your hands are empty" do
    player = Kenneytiny::Player.for(username("Kit"))
    assert_equal [], player.weapons
    assert player.give("dagger")
    assert_equal "dagger", player.reload.wielding
    assert player.give("sword")
    assert_not player.give("sword"), "one of each"
    assert_not player.give("banana"), "not a weapon"
    assert_equal %w[ dagger sword ], player.weapons
    assert_equal "dagger", player.reload.wielding, "still holding the first"
    assert_equal "dagger", player.as_wire[:weapon]
  end

  test "holding: only what you have, or nothing" do
    player = Kenneytiny::Player.for(username("Kit"))
    player.give("dagger")
    assert_not player.wield("sword")
    assert_equal "dagger", player.reload.wielding
    assert player.wield(nil)
    assert_nil player.reload.wielding
    assert_not player.as_wire.key?(:weapon)
    assert player.wield("dagger")
    assert_equal "Dagger", player.weapon.name
  end
end
