require "test_helper"

class Kenneytiny::WorldTest < ActionDispatch::IntegrationTest
  setup { town_square }

  def choose_character(id = "knight")
    post kenneytiny_character_path, params: { character: id }
  end

  test "the world requires a name" do
    get kenneytiny_root_path
    assert_redirected_to root_path
  end

  test "Mingle Town lists Kenney Tiny, with its own Create a space" do
    log_in "Pat"
    get worlds_path
    assert_select ".mt-world h2", text: "Kenney Tiny"
    assert_select "a[href='/kenneytiny']", text: "Enter Kenney Tiny"
    assert_select "a[aria-label='Create a space in Kenney Tiny'][href='/kenneytiny/spaces/new']"
  end

  test "first visit: the Spaces page, then a character, then Town Square" do
    log_in "Pat"
    get kenneytiny_root_path
    assert_response :success
    assert_select "[data-space=town] a", text: "Enter"

    get kenneytiny_space_path(tiny_town)
    assert_redirected_to new_kenneytiny_character_path(back: kenneytiny_space_path(tiny_town))
    follow_redirect!
    assert_select "input[name=character]", Kenneytiny::Character::ALL.size
    assert_select "input[name=character][checked]", 0

    post kenneytiny_character_path, params: { character: "knight", back: kenneytiny_space_path(tiny_town) }
    assert_redirected_to kenneytiny_space_path(tiny_town)
    follow_redirect!
    assert_redirected_to kenneytiny_space_map_path(tiny_town, town_square)
    follow_redirect!
    assert_response :success
    assert_select "#kt-game[data-map-id='#{town_square.id}'][data-username='Pat'][data-map-name='Town Square']"
    assert_select "#kt-game[data-video-mode='explicit'][data-space-url='/kenneytiny/spaces/town'][data-space-name='Kenney Tiny Town']"
    assert_select "#kt-game[data-assets-url='/kenneytiny/assets']"
  end

  test "the world page tells the game every character's tile" do
    log_in "Pat"
    choose_character
    get kenneytiny_space_map_path(tiny_town, town_square)
    characters = JSON.parse(css_select("#kt-game").first["data-characters"])
    assert_equal Kenneytiny::Character::TILES, characters
  end

  test "visiting doesn't seed: a deploy does (mingletown:seed)" do
    Kenneytiny::Map.delete_all
    Kenneytiny::Space.delete_all
    log_in "Pat"
    get kenneytiny_root_path
    assert_response :not_found
    assert_equal 0, Kenneytiny::Space.count
  end

  test "entering a space returns you to the map you were last on there" do
    log_in "Pat"
    choose_character
    Kenneytiny::Player.for(username("Pat")).enter(dungeon)
    get kenneytiny_space_path(tiny_town)
    assert_redirected_to kenneytiny_space_map_path(tiny_town, dungeon)
  end

  test "arriving through a portal places you at its arrival point" do
    log_in "Pat"
    choose_character
    get kenneytiny_space_map_path(tiny_town, dungeon, from: "town-square")
    arrive = town_square.portal_to(dungeon)["arrive"]
    player = Kenneytiny::Player.for(username("Pat"))
    assert_equal [ dungeon.id, arrive["x"].to_f, arrive["z"].to_f ], [ player.map_id, player.x, player.z ]
  end

  test "map JSON is served by slug, with its video mode" do
    log_in "Pat"
    get kenneytiny_space_map_path(tiny_town, dungeon, format: :json)
    body = response.parsed_body
    assert_equal [ "dungeon", "Dungeon", "proximity" ], [ body["slug"], body["name"], body["video_mode"] ]
    assert_equal "town-square", body.dig("map_data", "portals", 0, "to")
  end

  test "an unknown map is not found" do
    log_in "Pat"
    choose_character
    get kenneytiny_space_map_path(tiny_town, "nowhere")
    assert_response :not_found
  end

  test "a full map turns you away to the home map" do
    dungeon.update!(capacity: 1)
    Presence.claim(username("Quinn"), token: "q")
    Presence.locate(username("Quinn"), "q", world: "kenneytiny", location: dungeon.location)

    log_in "Pat"
    choose_character
    get kenneytiny_space_map_path(tiny_town, dungeon, from: "town-square")
    assert_redirected_to kenneytiny_space_map_path(tiny_town, town_square)
    follow_redirect!
    assert_select "[role=alert]", /Dungeon is full/
  end

  test "an unknown character is rejected" do
    log_in "Pat"
    post kenneytiny_character_path, params: { character: "character-robot" }
    assert_redirected_to new_kenneytiny_character_path
    assert_equal "Pick one of the characters.", flash[:alert]
  end

  test "the character page only goes back to local paths" do
    log_in "Pat"
    post kenneytiny_character_path, params: { character: "knight", back: "https://evil.example/" }
    assert_redirected_to kenneytiny_root_path
  end

  test "the character page shows your Kenney Tiny coins" do
    claimed("Dee")
    log_in "Dee", password: "hunter2hunter2"
    Kenneytiny::Player.for(username("Dee")).update!(coins: 25)
    get new_kenneytiny_character_path
    assert_select "[data-testid=coins]", /Coins: 25/
  end
end
