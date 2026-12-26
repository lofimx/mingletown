require "application_system_test_case"

# Acceptance tests for the Doom world (first person, drawn from WADs), through a real browser.
class DoomTest < ApplicationSystemTestCase
  include DoomSystemHelpers
  include AxeHelpers

  setup { lobby }

  test "a visitor walks into the Lobby with a character chosen for them, walks about, and comes back where they were" do
    enter_doom_as "Alice"

    assert_selector "[data-testid=roster-count]", text: "1 online"
    assert_equal "6,8", doom_cell
    assert_includes Doom::Character::ALL - Doom::Character::STAFF, doom_player("Alice").character

    doom_walk :arrow_up
    moved_to = doom_cell
    wait_until { doom_player("Alice").then { "#{it.x.round},#{it.z.round}" } == moved_to } # the server has them there too

    visit worlds_path
    go_into_doom_office
    assert_doom_ready
    assert_equal moved_to, doom_cell
  end

  test "the world has keyboard focus, says how to get about, and draws the office" do
    enter_doom_as "Alice"
    view = doom_view
    assert_match(/\ALobby, in first person. Walk with the up and down arrows, turn with left and right/, view["aria-label"])
    assert evaluate_script("document.activeElement === document.querySelector('#dm-game canvas')"), "the world should have focus on arrival"
    assert_announced "You're in Lobby. Nobody else is here yet."

    # Something was drawn: the middle of the view isn't all one colour.
    colours = evaluate_script(<<~JS)
      (() => {
        const c = document.querySelector("#dm-game canvas");
        const copy = document.createElement("canvas");
        copy.width = c.width; copy.height = c.height;
        copy.getContext("2d").drawImage(c, 0, 0);
        const d = copy.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        const seen = new Set();
        for (let i = 0; i < d.length; i += 4 * 97) seen.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
        return seen.size;
      })()
    JS
    assert_operator colours, :>, 20
    assert_accessible
  end

  test "the notice stand in the Lobby says how to get about, and Robin talks across the desk" do
    place "Alice", lobby, x: 10, z: 4, facing: :north
    enter_doom_as "Alice"
    assert_selector "[data-testid=action-prompt]", text: /Space\s+Read the notice stand/
    press :space
    assert_selector "dialog[open]", text: "Welcome to the Doom Office!"
    press :escape

    place "Alice", lobby, x: 6, z: 5, facing: :north
    visit current_path
    assert_doom_ready
    assert_selector "[data-testid=action-prompt]", text: /Space\s+Talk to Robin/
  end

  test "Space opens a filing cabinet; a claimed name keeps the coins" do
    Framework::Dice.rng = Struct.new(:value) { def rand = value }.new(0.0) # the likeliest find
    claimed("Alice")
    place "Alice", open_plan, x: 10, z: 6, facing: :east
    enter_doom_as "Alice", password: "hunter2hunter2"
    assert_selector "[data-testid=action-prompt]", text: /Space\s+Open the filing cabinet/
    press :space
    assert_announced(/in the filing cabinet/) # the prompt shows it only briefly
    wait_until { doom_player("Alice").coins.positive? }
    assert_includes doom_player("Alice").weapons, "foam_dart", "a claimed name has a foam dart blaster"
  ensure
    Framework::Dice.reset!
  end

  test "Space opens the kitchen door, and the lifts go between maps" do
    place "Alice", open_plan, x: 11, z: 2, facing: :east
    log_in_as "Alice"
    assert_selector "h1", text: "Choose a world"
    visit "/doom/spaces/town/maps/open-plan"
    assert_doom_ready
    assert_doom_joined "Open Plan"
    press :space
    assert_announced "It opens."
    sleep 1.5 # the door rises
    doom_walk :arrow_up
    assert_operator doom_cell.split(",").first.to_i, :>=, 12, "through the kitchen door"

    visit worlds_path # leave first, so the Open Plan's last move report can't land after we place her
    assert_selector "h1", text: "Choose a world"
    place "Alice", lobby, x: 3, z: 1, facing: :north
    visit "/doom/spaces/town/maps/lobby"
    assert_doom_ready
    key_down(:arrow_up)
    assert_selector ".dm-hud__map", text: "Open Plan", wait: 15
  ensure
    key_up(:arrow_up)
  end

  test "two people up for a fight in a combat space: a foam dart costs a heart, and both hear about it" do
    arena = make_space("arena", template: "empty", world: Doom)
    arena.update!(combat_allowed: true)
    arena.home_map.update!(video_mode: "explicit") # no proximity call, whose announcement would talk over the fight's
    Framework::Dice.rng = Struct.new(:value) { def rand = value }.new(0.0) # every shot in reach lands
    { "Rae" => [ 3, 6, Math::PI / 2 ], "Bo" => [ 5, 6, -Math::PI / 2 ] }.each do |name, (x, z, facing)|
      claimed(name)
      player = Doom::Player.for(username(name))
      player.update!(character: "blue", map: arena.home_map, x: x, z: z, facing: facing) # they face each other, two steps apart
      player.arm!
      player.switch_combat(true)
    end

    using_session(:bo) do
      log_in_as "Bo", password: "hunter2hunter2"
      visit doom_space_path(arena)
      doom_join
    end
    using_session(:rae) do
      log_in_as "Rae", password: "hunter2hunter2"
      visit doom_space_path(arena)
      doom_join
      assert_selector "#dm-roster li[data-username=Bo] .mt-roster__fighter svg[data-icon=sword]", visible: :all
      assert_match "X or right-click to shoot.", doom_view["aria-label"]
      press "x"
      assert_announced "You hit Bo. Bo has 4 of 5 hearts."
    end
    using_session(:bo) do
      assert_announced "Rae hit you with a foam dart. You have 4 of 5 hearts."
      assert_selector "[data-testid=hearts][aria-label='You have 4 of 5 hearts']"
      assert_accessible within: "[data-testid=hearts]"
    end
    assert_equal 4, doom_player("Bo").hearts
  ensure
    Framework::Dice.reset!
  end

  test "clicking someone in front of you calls them, and both see each other's video" do
    place "Bob", lobby, x: 6, z: 5, facing: :south
    place "Alice", lobby, x: 6, z: 7, facing: :north # Bob is two steps ahead, in the middle of her view
    using_session(:bob) do
      log_in_as "Bob"
      go_into_doom_office
      doom_join :with_media
    end
    using_session(:alice) do
      log_in_as "Alice"
      go_into_doom_office
      doom_join :with_media
      assert_selector "#dm-roster li[data-username=Bob]", visible: :all
      click_at doom_view
      assert_selector tile("Bob"), wait: CONNECT
      assert_accessible
    end
    using_session(:bob) do
      assert_selector tile("Alice"), wait: CONNECT
      assert_selector "#dm-roster li[data-username=Alice]", text: "On call", visible: :all
    end
  end

  test "What's here lists what's around, nearest first, and turns you to face one" do
    enter_doom_as "Alice"
    click_on "Menu"
    click_on "What's here"
    assert_selector "[data-whats-here] button", text: "Robin, 5 steps ahead"
    assert_accessible within: "#dm-menu"
    click_on "Clerk, 7 steps to your right"
    assert_announced "Facing Clerk."
  end

  test "a moderator uploads a WAD, makes a map from it, gives its exit somewhere to go, and walks into it" do
    claimed("Owner")
    make_space("annex", template: "empty", world: Doom)
    wad = Tempfile.new([ "annex", ".wad" ])
    wad.binmode
    room = Doom::LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "OCARP2", ceiling_flat: "OCEIL1", light: 200, wall: "OWALL2")
    lift = room.with(kind: :exit, ceiling: 112)
    b = Doom::LevelBuilder.new(rows: [ "  E  ", ".....", ".....", "....." ], zones: { "." => room, "E" => lift })
    b.thing(Doom::Things::PLAYER_START, 2, 3, angle: 90)
    b.thing(30001, 0, 1)
    wad.write(Doom::WadFile.write("PWAD", b.lumps("MAP01")))
    wad.close

    log_in_as "Owner", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"
    visit "/doom/spaces/annex/manage"
    assert_selector "h1", text: "Maps and WADs: Annex"
    attach_file "Upload a WAD", wad.path
    click_on "Upload"
    assert_text "with 1 map you can use"
    assert_accessible

    click_on "New map"
    fill_in "Name", with: "Annex Room"
    select "#{File.basename(wad.path, '.wad')}: MAP01", from: "Map"
    fill_in "Address (lowercase letters, digits and dashes)", with: "room"
    click_on "Create map"
    assert_selector "h1", text: "Annex Room settings"
    fill_in "What it says", with: "Mind the step."
    select "Main", from: "Exit at 2, 0 leads to"
    click_on "Save"
    assert_text "Annex Room saved."
    assert_accessible

    visit "/doom/spaces/annex/maps/room"
    assert_doom_ready
    assert_equal "2,3", doom_cell
    doom_walk :arrow_up
    key_down(:arrow_up)
    assert_selector ".dm-hud__map", text: "Main", wait: 15
  ensure
    key_up(:arrow_up)
    wad&.unlink
  end

  test "the help page lists the things WAD authors can use, and credits Freedoom" do
    log_in_as "Alice"
    assert_selector "h1", text: "Choose a world"
    visit doom_help_path
    assert_selector "td", text: "30007"
    assert_link "BSD licence"
    assert_accessible
  end
end
