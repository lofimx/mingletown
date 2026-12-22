require "test_helper"

# The action button over the map channel (Framework::MapChannelActions#use):
# containers that open and pay coins, for Kenney Tiny. Kenney Mini shares the
# code; its own test checks its usables reach the same actions.
class Kenneytiny::ActionsTest < ActionCable::Channel::TestCase
  tests Kenneytiny::MapChannel

  # A predictable dice roll (Framework::Dice): always +value+.
  Fixed = Struct.new(:value) { def rand = value }

  setup do
    @space = make_space("vault", template: "empty", world: Kenneytiny)
    @map = @space.home_map
    data = @map.map_data.deep_dup
    data["objects"] += [
      { "tile" => "dungeon:90", "x" => 3, "z" => 2, "blocks" => true, "layer" => "standing" },
      { "tile" => "town:107", "x" => 5, "z" => 2, "blocks" => true, "layer" => "standing" },
      { "tile" => "town:16", "x" => 6, "z" => 2, "blocks" => true, "layer" => "standing" }
    ]
    @map.update!(map_data: data)
    Framework::Dice.rng = Fixed.new(0.0) # every roll finds the most likely treasure
    travel_to Time.zone.parse("2026-12-19 12:00:00")
  end

  teardown { Framework::Dice.reset! }

  def join(name, at:, claimed: true)
    claimed(name) if claimed && !User.claimed(name)
    user = username(name)
    Presence.claim(user, token: "t-#{name}")
    Kenneytiny::Player.for(user).update!(character: "wizard")
    stub_connection username: user, presence_token: "t-#{name}"
    subscribe map_id: @map.id
    perform :move, x: at[0], z: at[1], facing: Math.atan2(1, 0)
  end

  def player(name) = Kenneytiny::Player.for(username(name))
  def found = transmissions.reverse.find { it["type"] == "found" }

  test "opening a chest next to you: everyone sees it open for 30 seconds, and a claimed name keeps the coins" do
    join "Rae", at: [ 2, 2 ]
    closes_at = (Time.current + 30.seconds).to_i * 1000
    assert_broadcast_on(@map.stream, type: "opened", x: 3, z: 2, closes_at: closes_at) { perform :use, x: 3, z: 2 }
    hammer = { "kind" => "hammer", "name" => "Hammer", "to_hit" => 0.05, "reach" => 0.25, "price" => 500 } # a roll of 0 finds a weapon, the first kind
    assert_equal({ "type" => "found", "x" => 3, "z" => 2, "kind" => "chest", "opened" => true, "coins" => 20, "weapon" => hammer, "kept" => true, "had" => false }, found)
    assert_equal 20, player("Rae").coins
    assert_equal %w[ hammer ], player("Rae").weapons
    assert_equal "hammer", player("Rae").wielding, "held, since Rae's hands were empty"
  end

  test "an action carries where it was sent from, so a move still on its way doesn't put the chest out of reach" do
    join "Rae", at: [ 8, 8 ] # the server last heard Rae was across the map
    assert_broadcast_on(@map.stream, type: "player_moved", username: "Rae", x: 2.0, z: 2.0, facing: 1.5) do
      perform :use, x: 3, z: 2, at: { "x" => 2, "z" => 2, "facing" => 1.5 } # as JSON arrives
    end
    assert_equal true, found["opened"]
    assert_in_delta 2.0, player("Rae").x
  end

  test "a use from out of reach says so" do
    join "Rae", at: [ 8, 8 ]
    perform :use, x: 3, z: 2
    assert_equal({ "type" => "out_of_reach", "x" => 3, "z" => 2 }, transmissions.last)
  end

  test "an open container is empty until it closes; then it can be opened again, but pays each person once every 10 minutes" do
    join "Rae", at: [ 2, 2 ]
    perform :use, x: 3, z: 2
    assert_no_broadcasts(@map.stream) { perform :use, x: 3, z: 2 }
    assert_equal false, found["opened"]
    assert_equal 0, found["coins"]

    travel 31.seconds
    perform :use, x: 3, z: 2
    assert_equal [ true, 0 ], found.values_at("opened", "coins"), "Rae rolled for this chest under 10 minutes ago"
    travel 10.minutes
    perform :use, x: 3, z: 2
    assert_equal 20, found["coins"]
    assert_equal 40, player("Rae").coins
  end

  test "barrels hand out ALttP's rupee pack in turn, per person" do
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:82", "x" => 2, "z" => 3, "blocks" => true, "layer" => "standing" } # a barrel
    @map.update!(map_data: data)
    join "Rae", at: [ 2, 2 ]
    coins = 4.times.map do
      perform :use, x: 2, z: 3
      travel 11.minutes
      found["coins"]
    end
    assert_equal Framework::Treasure::BARREL_SLOTS.first(4), coins
    assert_equal({ "barrel" => 4 }, player("Rae").treasure_turns)
  end

  test "an unclaimed name finds coins but doesn't keep them" do
    join "Zed", at: [ 2, 2 ], claimed: false
    perform :use, x: 3, z: 2
    assert_equal [ 20, "hammer", false ], [ found["coins"], found.dig("weapon", "kind"), found["kept"] ]
    assert_equal 0, player("Zed").coins
    assert_equal [], player("Zed").weapons
  end

  test "out of reach, scenery, and garbage do nothing" do
    join "Rae", at: [ 1, 2 ]
    assert_no_broadcasts(@map.stream) do
      perform :use, x: 3, z: 2 # two cells away
      perform :use, x: 6, z: 2 # a tree
      perform :use, x: "a", z: nil
    end
    assert_nil found
    assert_equal 0, player("Rae").coins
  end

  test "joining a map tells you which containers are open" do
    join "Rae", at: [ 4, 2 ]
    perform :use, x: 5, z: 2
    join "Bo", at: [ 2, 2 ]
    opened = transmissions.find { it["type"] == "containers" }
    assert_equal [ { "x" => 5, "z" => 2, "closes_at" => (Time.current + 30.seconds).to_i * 1000 } ], opened["open"]
  end

  test "a container a moderator adds while you're here can be used straight away" do
    join "Rae", at: [ 2, 2 ]
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:89", "x" => 2, "z" => 1, "blocks" => true, "layer" => "standing" }
    @map.update!(map_data: data)
    perform :use, x: 2, z: 1
    assert_equal "big_chest", found["kind"]
  end

  test "containers only hold weapons you haven't got" do
    Framework::Dice.rng = Fixed.new(0.99) # the rarest pick, and never in a chest
    join "Rae", at: [ 2, 2 ]
    perform :use, x: 3, z: 2
    assert_nil found["weapon"]
    Framework::Dice.rng = Fixed.new(0.0)
    Kenneytiny::Weapons.kinds.each { player("Rae").give(it) }
    travel 11.minutes
    perform :use, x: 3, z: 2
    assert_equal [ 20, nil ], found.values_at("coins", "weapon"), "nothing left to find"
  end

  test "a weapon lying about: take one, once; it stays for the next person" do
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:104", "x" => 2, "z" => 3, "blocks" => false, "layer" => "standing" }
    @map.update!(map_data: data)
    join "Rae", at: [ 2, 2 ]
    player("Rae").give("dagger")
    assert_no_broadcasts(@map.stream) { perform :use, x: 2, z: 3 } # already holding the dagger
    assert_equal [ "weapon", "sword", true, false ], [ found["kind"], found.dig("weapon", "kind"), found["kept"], found["had"] ]
    assert_equal %w[ dagger sword ], player("Rae").weapons
    perform :use, x: 2, z: 3
    assert_equal [ false, true ], found.values_at("kept", "had")
    assert_equal 1, @map.reload.map_data["objects"].count { it["tile"] == "dungeon:104" }
  end

  test "taking a weapon into empty hands: everyone sees you holding it" do
    data = @map.map_data.deep_dup
    data["objects"] << { "tile" => "town:118", "x" => 2, "z" => 3, "blocks" => false, "layer" => "standing" }
    @map.update!(map_data: data)
    join "Rae", at: [ 2, 2 ]
    assert_broadcast_on(@map.stream, type: "wielded", username: "Rae", weapon: "bow") { perform :use, x: 2, z: 3 }
  end
end
