require "test_helper"

class Pali::DreamsTest < ActiveSupport::TestCase
  setup do
    @player = Pali::Player.for(username("Rae"))
    @player.update!(character: "leaf")
  end

  def maps = pali_space.maps.live.index_by(&:slug)

  def waking(from, bed = {}) = Pali::Dreams.waking(bed:, from: pali_map(from), player: @player.reload, maps:, home: pali_space.home_map).then { |map, at| [ map&.slug, at ] }

  test "the first time you wake where the dream begins, then where you last were in it; and awake again, where you fell asleep" do
    @player.enter(pali_map("village"), at: { "x" => 4, "z" => 7 })
    assert_equal [ "lapin-perdu", pali_map("lapin-perdu").spawn ], waking("village")
    @player.enter(pali_map("lapin-perdu"))
    assert_equal [ "village", { "x" => 4.0, "z" => 7.0 } ], waking("lapin-perdu")
    @player.enter(pali_map("route"), at: { "x" => 9, "z" => 9 })
    @player.enter(pali_map("suttama"))
    assert_equal [ "route", { "x" => 9.0, "z" => 9.0 } ], waking("suttama")
  end

  test "sister villages' beds lead to each other, wherever you last were" do
    @player.enter(pali_map("champignelles"))
    bed = pali_map("champignelles").map_data["objects"].find { it["twin"] }
    assert_equal "chanterelle", waking("champignelles", bed).first
  end

  test "having begun nowhere awake, you wake at the space's home" do
    assert_equal "village", waking("lapin-perdu").first
  end

  test "the last village visited is remembered; the road isn't one" do
    @player.enter(pali_map("toulapin"))
    @player.enter(pali_map("route"))
    assert_equal "toulapin", @player.refuge
  end

  test "dream things stay in the dream" do
    @player.keep("lumiere")
    @player.keep("goat")
    assert_equal %w[ lumiere ], @player.bag(Pali::Era.fetch("dream"))
    assert_not_includes @player.bag(Pali::Era.fetch("ancient")), "lumiere"
  end
end
