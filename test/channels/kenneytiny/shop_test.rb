require "test_helper"

# Shops over the map channel (Framework::MapChannelActions#use, #buy) and
# moderators' gifts (#gift), for Kenney Tiny; Kenney Mini shares the code.
class Kenneytiny::ShopTest < ActionCable::Channel::TestCase
  tests Kenneytiny::MapChannel

  setup do
    @space = make_space("market", template: "empty", world: Kenneytiny)
    @map = @space.home_map
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:86", "x" => 3, "z" => 2, "blocks" => true, "layer" => "standing" } # the blacksmith
    @map.update!(map_data: data)
  end

  def join(name, at:, claimed: true, coins: 0)
    claimed(name) if claimed && !User.claimed(name)
    user = username(name)
    Presence.claim(user, token: "t-#{name}")
    Kenneytiny::Player.for(user).update!(character: "wizard", coins: coins)
    stub_connection username: user, presence_token: "t-#{name}"
    subscribe map_id: @map.id
    perform :move, x: at[0], z: at[1], facing: 0
  end

  def player(name) = Kenneytiny::Player.for(username(name))
  def last(type) = transmissions.reverse.find { it["type"] == type }

  test "the blacksmith is a shop: using them lists the world's weapons, cheapest first, with your coins" do
    join "Rae", at: [ 2, 2 ], coins: 450
    perform :use, x: 3, z: 2
    shop = last("shop")
    assert_equal [ 3, 2, 450, true ], shop.values_at("x", "z", "coins", "claimed")
    assert_equal Kenneytiny::Weapons.kinds.sort_by { Framework::Weapons.get(it).price }, shop["items"].map { it["kind"] }
    assert_equal({ "kind" => "dagger", "name" => "Dagger", "to_hit" => 0.1, "reach" => 0, "price" => 400 }, shop["items"].first)
    assert_equal [], shop["owned"]
  end

  test "buying a weapon you can afford: the coins go, you keep it and hold it" do
    join "Rae", at: [ 2, 2 ], coins: 450
    assert_broadcast_on(@map.stream, type: "wielded", username: "Rae", weapon: "dagger") do
      perform :buy, x: 3, z: 2, weapon: "dagger"
    end
    assert_equal({ "type" => "bought", "weapon" => "dagger", "coins" => 50 }, last("bought"))
    assert_equal 50, player("Rae").coins
    assert_equal %w[ dagger ], player("Rae").weapons
    assert_equal "dagger", player("Rae").wielding
  end

  test "you can't buy what you can't afford, already have, or with an unclaimed name; nor from afar" do
    join "Rae", at: [ 2, 2 ], coins: 450
    perform :buy, x: 3, z: 2, weapon: "sword"
    assert_equal({ "type" => "not_bought", "weapon" => "sword", "reason" => "coins", "coins" => 450 }, last("not_bought"))
    perform :buy, x: 3, z: 2, weapon: "dagger"
    perform :buy, x: 3, z: 2, weapon: "dagger"
    assert_equal "owned", last("not_bought")["reason"]
    assert_equal 50, player("Rae").coins
    perform :buy, x: 3, z: 2, weapon: "banana"
    assert_equal "unknown", last("not_bought")["reason"]

    join "Bo", at: [ 2, 2 ], claimed: false, coins: 900
    perform :buy, x: 3, z: 2, weapon: "dagger"
    assert_equal "unclaimed", last("not_bought")["reason"]
    assert_equal 900, player("Bo").coins

    join "Cy", at: [ 8, 8 ], coins: 900
    perform :buy, x: 3, z: 2, weapon: "dagger"
    assert_equal "out_of_reach", transmissions.last["type"]
    assert_equal 900, player("Cy").coins
  end

  test "you're served across a counter: two cells straight ahead, not diagonally" do
    join "Rae", at: [ 3, 4 ], coins: 450
    perform :buy, x: 3, z: 2, weapon: "dagger"
    assert_equal "bought", last("bought")["type"]

    join "Bo", at: [ 2, 3 ], coins: 450
    perform :use, x: 3, z: 2
    assert_equal "out_of_reach", transmissions.last["type"]
  end

  test "only a shop sells" do
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:90", "x" => 5, "z" => 2, "blocks" => true, "layer" => "standing" } # a chest
    @map.update!(map_data: data)
    join "Rae", at: [ 4, 2 ], coins: 900
    perform :buy, x: 5, z: 2, weapon: "dagger"
    assert_nil last("bought")
    assert_equal 900, player("Rae").coins
  end

  test "moderators give themselves every weapon, or coins" do
    join "Owner", at: [ 8, 8 ]
    perform :gift, weapons: true
    assert_equal Kenneytiny::Weapons.kinds.sort, player("Owner").weapons.sort
    assert_equal Kenneytiny::Weapons.kinds.sort, last("gifted")["weapons"].sort
    assert_equal 0, last("gifted")["coins"]
    perform :gift, coins: true
    assert_equal({ "type" => "gifted", "weapons" => [], "coins" => 1000 }, last("gifted"))
    assert_equal 1000, player("Owner").coins
  end

  test "others can't give themselves things" do
    join "Rae", at: [ 8, 8 ]
    perform :gift, weapons: true
    perform :gift, coins: true
    assert_nil last("gifted")
    assert_equal [], player("Rae").weapons
    assert_equal 0, player("Rae").coins
  end
end
