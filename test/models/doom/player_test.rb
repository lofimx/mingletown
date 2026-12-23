require "test_helper"

module Doom
  class PlayerTest < ActiveSupport::TestCase
    test "arriving at a map's start faces the way the start does; through a lift, away from it" do
      player = Player.for(username("Kim"))
      player.enter(lobby)
      assert_in_delta Math::PI, player.facing, 1e-9, "the Lobby's start faces north"

      lift = lobby.portals.find { it["to"] == "open-plan" }
      player.enter(open_plan, at: lift["arrive"])
      assert_in_delta Math::PI, player.facing.abs, 1e-9, "arriving in the Open Plan, you face north, away from its lift"
    end

    test "a move reported from a map they've since left doesn't move them on the new one (a portal's last report arriving late)" do
      player = Player.for(username("Kim"))
      player.enter(lobby)
      stale = Player.find(player.id) # the Lobby's channel still holds this
      player.enter(open_plan, at: { "x" => 4, "z" => 5 })

      assert_not stale.move_to(x: 3.0, z: 1.0, facing: 0.0, on: lobby)
      assert_equal [ open_plan.id, 4.0, 5.0 ], player.reload.values_at(:map_id, :x, :z)
      assert player.move_to(x: 6.0, z: 5.0, facing: 0.0, on: open_plan)
      assert_equal 6.0, player.reload.x
    end

    test "a newcomer is given a character, never the staff's colours; a claimed name gets a foam dart blaster once" do
      player = Player.for(username("Kim"))
      player.choose_random_character!
      assert_includes Character::ALL - Character::STAFF, player.character

      player.arm!
      player.arm!
      assert_equal [ "foam_dart" ], player.weapons
      assert_equal "foam_dart", player.wielding
    end
  end
end
