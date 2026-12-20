require "test_helper"

# Fights over the map channel (Framework::MapChannelActions#attack): only in
# spaces that allow combat, only between people up for a fight.
class Kenneytiny::CombatTest < ActionCable::Channel::TestCase
  tests Kenneytiny::MapChannel

  Fixed = Struct.new(:value) { def rand = value }
  EAST = Math::PI / 2

  setup do
    @space = make_space("arena", template: "empty", world: Kenneytiny)
    @space.update!(combat_allowed: true)
    @map = @space.home_map
    @spawn = @map.spawn
    travel_to Time.zone.parse("2026-12-19 12:00:00")
    %w[ Rae Bo ].each { claimed(it) }
    up_for_a_fight "Rae"
    up_for_a_fight "Bo"
    place "Bo", at: [ 5, 4 ]
    Framework::Dice.rng = Fixed.new(0.5) # hits anything likelier than 50%
  end

  teardown { Framework::Dice.reset! }

  def player(name) = Kenneytiny::Player.for(username(name))

  def up_for_a_fight(name) = player(name).tap { it.update!(character: "wizard") }.switch_combat(true)

  # Someone else on the map, standing at +at+.
  def place(name, at:)
    Presence.claim(username(name), token: "t-#{name}")
    Presence.locate(username(name), "t-#{name}", world: "kenneytiny", location: @map.location)
    player(name).update!(map: @map, x: at[0], z: at[1])
  end

  def join(name, at:, facing: EAST)
    Presence.claim(username(name), token: "t-#{name}")
    player(name).update!(character: "wizard")
    stub_connection username: username(name), presence_token: "t-#{name}"
    subscribe map_id: @map.id
    perform :move, x: at[0], z: at[1], facing: facing
  end

  test "a direct hit costs a heart, and everyone sees it" do
    join "Rae", at: [ 4, 4 ]
    refill_at = (Time.current + 10.seconds).to_i * 1000
    assert_broadcast_on(@map.stream, type: "attacked", by: "Rae", target: "Bo", hit: true, hearts: 4, refill_at: refill_at, weapon: nil) { perform :attack }
    assert_equal 4, player("Bo").hearts
  end

  test "a glancing blow at 20% misses a 50% roll" do
    join "Rae", at: [ 5, 3 ] # Bo is beside you, not in front
    assert_broadcast_on(@map.stream, type: "attacked", by: "Rae", target: "Bo", hit: false, hearts: 5, refill_at: nil, weapon: nil) { perform :attack }
  end

  test "nobody in reach: a swing at the air" do
    join "Rae", at: [ 1, 1 ]
    assert_broadcast_on(@map.stream, type: "attacked", by: "Rae", target: nil, hit: false, weapon: nil) { perform :attack }
  end

  test "one attack a second" do
    join "Rae", at: [ 4, 4 ]
    perform :attack
    perform :attack
    assert_equal 4, player("Bo").hearts
    travel 1.second
    perform :attack
    assert_equal 3, player("Bo").hearts
  end

  test "the last heart knocks them back to the spawn with full hearts; coins are kept" do
    player("Bo").update!(hearts: 1, last_hit_at: Time.current, coins: 40)
    join "Rae", at: [ 4, 4 ]
    assert_broadcast_on(@map.stream, type: "knocked_out", username: "Bo", by: "Rae", x: @spawn["x"], z: @spawn["z"]) { perform :attack }
    bo = player("Bo")
    assert_equal [ 5, @spawn["x"], @spawn["z"], 40 ], [ bo.hearts, bo.x, bo.z, bo.coins ]
  end

  test "hearts refill after 10 seconds without a hit" do
    player("Bo").update!(hearts: 1, last_hit_at: Time.current - 11.seconds)
    join "Rae", at: [ 4, 4 ]
    perform :attack
    assert_equal 4, player("Bo").hearts
  end

  test "no fights without combat in the space, without the switch, or with people who aren't up for one" do
    @space.update!(combat_allowed: false)
    join "Rae", at: [ 4, 4 ]
    assert_no_broadcasts(@map.stream) { perform :attack }

    @space.update!(combat_allowed: true)
    player("Bo").update!(combat_on_at: nil)
    perform :attack
    assert_equal 5, player("Bo").hearts, "Bo isn't up for a fight"

    player("Bo").update!(combat_on_at: Time.current)
    player("Rae").update!(combat_on_at: nil)
    travel 2.seconds
    assert_no_broadcasts(@map.stream) { perform :attack }
  end

  test "the roster says who's up for a fight, and their hearts while hurt" do
    player("Bo").update!(hearts: 3, last_hit_at: Time.current)
    join "Rae", at: [ 1, 1 ]
    bo = transmissions.find { it["type"] == "roster" }["players"].find { it["username"] == "Bo" }
    assert_equal [ true, 3, (Time.current + 10.seconds).to_i * 1000 ], bo.values_at("fighting", "hearts", "refill_at")
  end

  test "a weapon reaches further, hits more often, and is named" do
    player("Rae").give("spear") # +5%, a cell further
    join "Rae", at: [ 3, 4 ]    # Bo is two cells ahead
    assert_broadcast_on(@map.stream, type: "attacked", by: "Rae", target: "Bo", hit: true, hearts: 4,
      refill_at: (Time.current + 10.seconds).to_i * 1000, weapon: "spear") { perform :attack }
  end

  test "holding: what you've kept, or nothing; everyone sees" do
    player("Rae").give("spear")
    player("Rae").give("sword")
    join "Rae", at: [ 1, 1 ]
    assert_broadcast_on(@map.stream, type: "wielded", username: "Rae", weapon: "sword") { perform :wield, weapon: "sword" }
    assert_broadcast_on(@map.stream, type: "wielded", username: "Rae", weapon: nil) { perform :wield, weapon: nil }
    assert_no_broadcasts(@map.stream) { perform :wield, weapon: "wand" }
    assert_nil player("Rae").wielding
  end
end
