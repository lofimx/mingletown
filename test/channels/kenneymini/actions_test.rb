require "test_helper"

# Kenney Mini's usables reach the shared action button (the details are in
# test/channels/kenneytiny/actions_test.rb).
class Kenneymini::ActionsTest < ActionCable::Channel::TestCase
  tests Kenneymini::MapChannel

  Fixed = Struct.new(:value) { def rand = value }

  setup do
    @map = make_space("vault").home_map
    data = @map.map_data.deep_dup
    data["objects"] << { "pack" => "dungeon", "model" => "chest", "x" => 3, "z" => 2, "rot" => 0, "blocks" => true }
    @map.update!(map_data: data)
    Framework::Dice.rng = Fixed.new(0.0)
    claimed("Rae")
    rae = username("Rae")
    Presence.claim(rae, token: "t1")
    Kenneymini::Player.for(rae).update!(character: "character-knight")
    stub_connection username: rae, presence_token: "t1"
    subscribe map_id: @map.id
    perform :move, x: 2, z: 2, facing: 0
  end

  teardown { Framework::Dice.reset! }

  test "a chest opens for everyone and pays a claimed name" do
    assert_broadcasts(@map.stream, 1) { perform :use, x: 3, z: 2 }
    assert_equal [ "chest", 20, true ], transmissions.last.values_at("kind", "coins", "kept")
    assert_equal 20, Kenneymini::Player.for(username("Rae")).coins
  end
end
