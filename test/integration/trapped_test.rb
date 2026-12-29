require "test_helper"

# Nobody is ever stuck, in any world: coming back to a place they can't get
# out of, they're put somewhere safe, told so, and lose nothing.
class TrappedTest < ActionDispatch::IntegrationTest
  # A cell of +map+ that something's in the way of.
  def blocked(map) = map.map_data["objects"].find { it["blocks"] }.values_at("x", "z").map(&:to_f)

  test "in Kenney Mini, back to the map's start" do
    log_in "Pat"
    post kenneymini_character_path, params: { character: "character-knight" }
    player = Kenneymini::Player.for(username("Pat"))
    player.enter(plaza)
    x, z = blocked(plaza)
    player.update!(x:, z:)
    get kenneymini_space_map_path(town, plaza)
    assert_response :success
    assert_select "[role=alert], .mt-flash, .km-flash", text: /no way out/
    assert_equal plaza.spawn.values_at("x", "z").map(&:to_f), player.reload.then { [ it.x, it.z ] }
  end

  test "in Kenney Tiny, back to the map's start, with everything they had" do
    log_in "Pat"
    post kenneytiny_character_path, params: { character: "knight" }
    player = Kenneytiny::Player.for(username("Pat"))
    player.enter(town_square)
    player.give("dagger")
    x, z = blocked(town_square)
    player.update!(x:, z:)
    get kenneytiny_space_map_path(tiny_town, town_square)
    assert_response :success
    assert_equal town_square.spawn.values_at("x", "z").map(&:to_f), player.reload.then { [ it.x, it.z ] }
    assert_equal %w[ dagger ], player.weapons
  end

  test "in Pali's waking world, back to the map's start" do
    log_in "Pat"
    player = Pali::Player.for(username("Pat"))
    player.update!(character: "indigo")
    village = pali_map("village")
    player.enter(village)
    x, z = blocked(village)
    player.update!(x:, z:)
    get pali_space_map_path(pali_space, village)
    assert_select "#pl-game[data-slept=freed]"
    assert_equal village.spawn.values_at("x", "z").map(&:to_f), player.reload.then { [ it.x, it.z ] }
  end

  test "in the dream, to where you'd wake out of hearts, keeping everything" do
    log_in "Pat"
    player = Pali::Player.for(username("Pat"))
    player.update!(character: "indigo")
    player.enter(pali_map("cathedrale"))
    player.enter(pali_map("chateau"))
    player.keep("menthe")
    player.update!(x: 12.0, z: 7.0) # in the moat, where the drawbridge was
    refuge = player.reload.refuge

    get pali_space_map_path(pali_space, pali_map("chateau"))
    assert_redirected_to pali_space_map_path(pali_space, pali_map(refuge), sleep: "freed")
    follow_redirect!
    assert_select "#pl-game[data-slept=freed][data-map-slug='#{refuge}']"
    assert_equal pali_map(refuge).wake.values_at("x", "z").map(&:to_f), player.reload.then { [ it.x, it.z ] }
    assert player.carries?("menthe")
  end

  test "in the dream, on the drawbridge while it's down, you stay where you are" do
    player = Pali::Player.for(username("Pat"))
    grounds = pali_map("chateau")
    assert grounds.trapped?(12.0, 7.0, player)
    Pali::Deed.note(player, grounds, *grounds.bar_at("pont-levis").values_at("x", "z"), "cleared")
    assert_not grounds.trapped?(12.0, 7.0, player)
    assert_not pali_map("chateau-cuisine").trapped?(13.0, 8.0, player), "up on the high table: there's a springboard"
    assert_not pali_map("chateau-grotte").trapped?(15.0, 6.0, player), "up on the ledge: there's a slope"
  end
end
