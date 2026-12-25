require "test_helper"

class Pali::WorldTest < ActionDispatch::IntegrationTest
  setup { pali_space }

  def enter(name = "Pat", character: "indigo")
    log_in name
    post pali_character_path, params: { character: character }
  end

  test "the world requires a name" do
    get pali_root_path
    assert_redirected_to root_path
  end

  test "Mingle Town lists Pali, without Create a space" do
    log_in "Pat"
    get worlds_path
    assert_select ".mt-world h2", text: "Pali"
    assert_select "a[href='/pali']", text: "Enter Pali"
    assert_select "a[aria-label='Create a space in Pali']", 0
  end

  test "first visit: a character, then where to begin: in India, the Village" do
    log_in "Pat"
    get pali_root_path
    assert_redirected_to pali_space_path(pali_space)
    follow_redirect!
    assert_redirected_to new_pali_character_path(back: pali_space_path(pali_space))
    follow_redirect!
    assert_select "input[name=character]", Pali::Character::ALL.size
    assert_select "input[name=character][checked]", 0

    post pali_character_path, params: { character: "ochre", back: pali_space_path(pali_space) }
    follow_redirect!
    assert_redirected_to pali_space_beginning_path(pali_space)
    follow_redirect!
    assert_select "h1", text: "Where would you like to begin?"
    assert_equal %w[ india quebec france japan ], css_select("button[name=region]").map { it["value"] }
    post pali_space_beginning_path(pali_space), params: { region: "india" }
    assert_redirected_to pali_space_map_path(pali_space, pali_map("village"))
    follow_redirect!
    assert_response :success
    assert_select "#pl-game[data-map-name='Village'][data-username='Pat'][data-era='ancient'][data-period='the time of the Buddha']"
    assert_select "#pl-game[data-video-mode='explicit'][data-space-url='/pali/spaces/pali']"
  end

  test "a monk's robes aren't a character" do
    log_in "Pat"
    post pali_character_path, params: { character: "monk" }
    assert_redirected_to new_pali_character_path
    assert_nil Pali::Player.for(Username.new("Pat")).character
  end

  test "the HUD says where and when: the place in Latin to begin with, marked as Pali" do
    enter
    get pali_space_map_path(pali_space, pali_map("jetavana"))
    assert_select "[data-testid=place] span[lang='pi-Latn'][data-script-text='Jetavana'][data-script-lang='pi']", text: "Jetavana"
    assert_select "[data-testid=era]", text: "· the time of the Buddha"

    get pali_space_map_path(pali_space, pali_map("sineru"))
    assert_select "[data-testid=place] [data-script-text]", text: "Dhamma Sineru"
    assert_select "[data-testid=era]", text: "· today"
    assert_select "#pl-game.pl-game--modern"

    get pali_space_map_path(pali_space, pali_map("village"))
    assert_select "[data-testid=place] [data-script-text]", text: "Gāma"
    assert_select ".pl-hud__map", text: "Village"
  end

  test "the menu has the script switch and the ways out of this map" do
    enter
    get pali_space_map_path(pali_space, pali_map("jetavana"))
    assert_select "#pl-menu [data-script-switch] input[type=radio][value=latn][checked]"
    assert_select "#pl-menu [data-script-switch] input[type=radio][value=deva]"
    assert_select "#pl-menu [data-portal-to=village]", text: "Go to the village"
    assert_select "#pl-menu [data-travel-to=sineru]", text: "Go to Dhamma Sineru, today (meditate in a cell)"
  end

  test "the map's data, with its era, place, signs and people" do
    enter
    get pali_space_map_path(pali_space, pali_map("village"), format: :json)
    json = response.parsed_body
    assert_equal "ancient", json.dig("map_data", "era")
    assert_equal({ "text" => "Gāma", "lang" => "pi" }, json.dig("map_data", "place"))
    usables = json.dig("map_data", "usables")
    assert_equal %w[ sign npc take sleep npc npc sign npc npc npc ], usables.map { it["kind"] }
    potter = usables.find { it["npc"] == "potter" }
    assert_equal({ "x" => 14, "z" => 11, "kind" => "npc", "name" => "Bhaddā", "names" => { "pi" => "Bhaddā", "sa" => "Bhadrā" },
                   "voice" => { "name" => "priya", "speed" => 1.0 }, "text" => "" },
                 potter.except("npc"))
  end

  test "meditating in a cell at Jetavana opens your eyes in the same cell at Dhamma Sineru" do
    enter
    get pali_space_map_path(pali_space, pali_map("jetavana"))
    _n, x, z = Pali::SeedMap.cells[5]
    player = Pali::Player.for(Username.new("Pat"))
    player.update!(x: x, z: z)
    get pali_space_map_path(pali_space, pali_map("sineru"), from: "jetavana")
    assert_equal [ pali_map("sineru").id, x.to_f, z.to_f ], [ player.reload.map_id, player.x, player.z ]
    assert_select "#pl-game[data-meditated=true]"
  end

  test "from nowhere near a cell, the other era's map takes you in at its spawn" do
    enter
    get pali_space_map_path(pali_space, pali_map("jetavana")) # at its spawn, by the road
    get pali_space_map_path(pali_space, pali_map("sineru"), from: "jetavana")
    player = Pali::Player.for(Username.new("Pat"))
    assert_equal pali_map("sineru").spawn.values_at("x", "z").map(&:to_f), [ player.x, player.z ]
    assert_select "#pl-game[data-meditated]", 0
  end

  test "what you carry is on the page" do
    enter
    Pali::Player.for(Username.new("Pat")).keep("bowl")
    get pali_space_map_path(pali_space, pali_map("village"))
    bag = JSON.parse(css_select("#pl-game").first["data-bag"])
    assert_equal [ "bowl" ], bag.map { it["key"] }
    assert_equal({ "pi" => "pāti", "sa" => "pātrī", "hi" => "kaṭorā", "fr" => "bol", "ja" => "お椀", "ja-Hira" => "おわん" }, bag.first["words"])
  end

  test "beginning somewhere else puts you at that country's centre, at its gate, even if you were there" do
    enter
    get pali_space_map_path(pali_space, pali_map("village"))
    assert_select "#pl-menu a[href='#{pali_space_beginning_path(pali_space, back: pali_space_map_path(pali_space, pali_map("village")))}']", text: "Begin somewhere else"
    player = Pali::Player.for(Username.new("Pat"))
    2.times do
      post pali_space_beginning_path(pali_space), params: { region: "quebec" }
      assert_redirected_to pali_space_map_path(pali_space, pali_map("suttama"))
      spawn = pali_map("suttama").spawn
      assert_equal [ pali_map("suttama").id, spawn["x"], spawn["z"] ], player.reload.then { [ it.map_id, it.x, it.z ] }
      player.update!(x: 3.0, z: 3.0)
    end
    post pali_space_beginning_path(pali_space), params: { region: "atlantis" }
    assert_redirected_to pali_space_beginning_path(pali_space)
  end

  test "beginning needs a character first" do
    log_in "Pat"
    get pali_space_beginning_path(pali_space)
    assert_redirected_to new_pali_character_path(back: pali_space_beginning_path(pali_space))
  end

  test "you go back to the map you were last on" do
    enter
    get pali_space_map_path(pali_space, pali_map("jetavana"))
    get pali_space_path(pali_space)
    assert_redirected_to pali_space_map_path(pali_space, pali_map("jetavana"))
  end

  test "the Settings page has Pali's section, with its script switch" do
    log_in "Pat"
    get settings_path
    assert_select "[data-world-settings=pali] h2", text: "Pali"
    assert_select "[data-world-settings=pali] [data-script-switch][aria-describedby=pl-script-hint] input[type=radio]", 2
  end

  test "names autocomplete over Pali's players" do
    enter "Pat"
    Pali::Player.for(Username.new("Ada")).update!(character: "sky")
    get pali_names_path(q: "a")
    assert_equal [ "Ada" ], response.parsed_body.map { it["name"] }
  end
end
