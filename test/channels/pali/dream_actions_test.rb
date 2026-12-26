require "test_helper"

class Pali::DreamActionsTest < ActionCable::Channel::TestCase
  tests Pali::MapChannel

  setup do
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
  end

  def be_on(slug, x, z)
    @player.enter(pali_map(slug), at: { "x" => x, "z" => z })
    @at = { "x" => x.to_f, "z" => z.to_f, "facing" => 0.0 }
    subscribe map_id: pali_map(slug).id
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  def rest = @player.update_columns(last_attack_at: nil)

  def cast(**data)
    rest
    perform :cast, at: @at, **data
  end

  test "falling asleep in a bed, and waking up in one" do
    be_on "village", 4, 7
    perform :sleep, x: 4, z: 6, at: @at
    assert_equal [ "lapin-perdu", "asleep" ], last("travel").values_at("to", "sleep")
    assert_equal "lapin-perdu", @player.reload.map.slug
  end

  test "only in a bed, and only next to it" do
    be_on "village", 4, 7
    perform :sleep, x: 4, z: 8, at: @at
    be_on "village", 12, 8
    perform :sleep, x: 4, z: 6, at: @at
    assert_nil last("travel")
  end

  test "a spell you know clears what waits for it, for you, for good" do
    @player.keep("lumiere")
    be_on "foret", 18, 6
    cast text: "Lumiere!", x: nil, z: nil
    assert_equal({ "x" => 18, "z" => 5 }, last("spell")["cleared"].slice("x", "z"))
    assert_equal %w[ cleared ], Pali::Deed.on(@player, pali_map("foret")).pluck(:kind)
  end

  test "a word you haven't learnt fizzles" do
    be_on "foret", 18, 6
    cast text: "Lumière"
    assert_equal "unknown", last("fizzled")["reason"]
    cast spell: "lumiere"
    assert_nil last("spell")
  end

  test "magic beats what weapons go straight through, and it drops its coins once" do
    @player.keep("glace")
    @player.keep("baton")
    be_on "foret", 7, 3
    rest
    perform :attack, x: 7, z: 2, near: { "x" => 7, "z" => 2 }, at: @at
    assert last("fought"), transmissions.inspect
    assert_equal [ false, true ], last("fought").values_at("hit", "magic_only")
    assert_difference -> { @player.reload.coins }, 3 do
      cast spell: "glace", x: 7, z: 2, near: { "x" => 7, "z" => 2 }
      assert last("spell")["fought"]["beaten"], transmissions.inspect
      cast spell: "glace", x: 7, z: 2, near: { "x" => 7, "z" => 2 }
    end
    assert_nil last("spell")["fought"], "it's gone for now"
  end

  test "a monster can't be hit from across the forest, or said to be where it never goes" do
    be_on "foret", 12, 14
    rest
    perform :attack, x: 4, z: 13, near: { "x" => 4, "z" => 13 }, at: @at
    rest
    perform :attack, x: 4, z: 13, near: { "x" => 12, "z" => 14 }, at: @at
    assert_equal 2, transmissions.count { it["type"] == "missed" }
  end

  test "out of hearts, you wake in the last village, with everything you had" do
    @player.enter(pali_map("toulapin"))
    @player.keep("baton")
    be_on "foret", 4, 12
    @player.update_columns(hearts: 1, last_hit_at: 2.seconds.ago)
    perform :struck, x: 4, z: 13
    assert_equal [ "toulapin", "fainted" ], last("travel").values_at("to", "sleep")
    @player.reload
    assert_equal [ "toulapin", Framework::Health::MAX, true ], [ @player.map.slug, @player.hearts, @player.carries?("baton") ]
  end

  test "a blow costs a heart, but not two at once; and none while awake" do
    be_on "foret", 4, 12
    2.times { perform :struck, x: 4, z: 13 }
    assert_equal 1, transmissions.count { it["type"] == "hurt" }
    assert_equal Framework::Health::MAX - 1, @player.reload.hearts
  end

  LAIR = { x: 13, z: 9, near: { "x" => 13, "z" => 9 } }.freeze

  def worn_down
    @player.keep("glace")
    be_on "antre", 11, 9
    6.times { cast spell: "glace", **LAIR }
  end

  test "the great dragon can be worn down, but never beaten, without the right words" do
    worn_down
    assert_equal [ 1, false, true ], last("spell")["fought"].values_at("hearts", "beaten", "last_heart")
    cast spell: "glace", **LAIR
    assert_equal 1, last("spell")["fought"]["hearts"]
    assert_nil Pali::Deed.at(@player, pali_map("antre"), 13, 9).then { it if it.kind == "befriended" }
  end

  test "peace means nothing to her while she's strong; on her last heart it makes her a friend for good, with the crown" do
    @player.keep("grande-paix")
    be_on "antre", 11, 9
    cast text: "Faisons la paix, grand dragon !", **LAIR
    assert_equal [ 12, false ], last("spell")["fought"].values_at("hearts", "hit")

    worn_down
    cast text: "faisons la paix grand dragon", **LAIR
    assert last("spell")["fought"]["befriended"], transmissions.last.inspect
    assert_equal [ "ga_graoully", true, "couronne" ], [ *last("quest").values_at("quest", "done"), last("quest")["given"].sole["key"] ]
    travel_to(1.day.from_now) do
      cast spell: "glace", **LAIR
      assert_nil last("spell")["fought"], "nobody fights a friend"
    end
  end

  test "the dragon can be talked to only once she's a friend" do
    be_on "antre", 15, 8
    perform :talk, x: 16, z: 8, at: @at
    assert_nil last("conversation")
    Pali::Deed.note(@player, pali_map("antre"), 13, 9, "befriended")
    perform :talk, x: 16, z: 8, at: @at
    assert_equal "ga_graoully", last("conversation")["npc"]
  end

  test "beating what guards a gate opens it, for you, for good" do
    @player.keep("lumiere")
    be_on "grottes", 4, 9
    2.times { cast spell: "lumiere", x: 5, z: 8, near: { "x" => 5, "z" => 8 } }
    assert_equal [ { "x" => 7, "z" => 9 } ], last("spell")["fought"]["opened"]
    assert_equal "cleared", Pali::Deed.at(@player, pali_map("grottes"), 7, 9).kind
  end

  test "the bells open the door when rung in order, whatever was rung before" do
    be_on "escaliers", 11, 11
    bells = { "soleil" => 10, "lune" => 17, "etoile" => 6 }
    ring = lambda do |note|
      @at = { "x" => bells[note].to_f, "z" => 11.0, "facing" => 0.0 }
      @player.update_columns(x: bells[note], z: 11)
      perform :ring, x: bells[note], z: 10, at: @at
      last("rang")
    end
    assert_nil %w[ lune soleil etoile ].map(&ring).last["opened"]
    assert_equal({ "x" => 12, "z" => 8 }, %w[ soleil lune etoile ].map(&ring).last["opened"])
    assert Pali::Deed.at(@player, pali_map("escaliers"), 12, 8)
  end

  test "you choose which weapon to hold, among those you carry" do
    @player.keep("baton")
    be_on "foret", 12, 14
    perform :hold, weapon: "baton"
    assert_equal "baton", last("held")["weapon"]
    assert_equal "baton", @player.reload.wielding
    perform :hold, weapon: "epee"
    perform :hold, weapon: "tambour"
    assert_equal 1, transmissions.count { it["type"] == "held" }, "not in the bag, or not a weapon"
    perform :hold, weapon: nil
    assert_nil @player.reload.wielding
  end

  test "beaten on the mountain, you wake in the graveyard by the cathedral, though you never slept there" do
    @player.enter(pali_map("bazar"))
    @player.keep("lanterne")
    be_on "grottes", 5, 9
    @player.update_columns(hearts: 1, last_hit_at: 2.seconds.ago)
    perform :struck, x: 5, z: 8
    assert_equal [ "cathedrale", "fainted" ], last("travel").values_at("to", "sleep")
    @player.reload
    assert_equal [ 18, 12, true ], [ @player.x.to_i, @player.z.to_i, @player.carries?("lanterne") ]
  end

  test "the story read to its end is a step of the owl's quest" do
    be_on "ruelles", 20, 6
    perform :finished_story, x: 20, z: 5, at: @at
    assert_equal [ "ga_chevre", "read", false ], last("quest").values_at("quest", "step", "done")
    perform :finished_story, x: 20, z: 5, at: @at
    assert_equal 1, transmissions.count { it["type"] == "quest" }
  end
end
