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
end
