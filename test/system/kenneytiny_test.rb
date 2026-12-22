require "application_system_test_case"

# Acceptance tests for the Kenney Tiny (2D) world, through a real browser.
class KenneytinyTest < ApplicationSystemTestCase
  include KenneytinySystemHelpers
  include AxeHelpers

  PHONE = [ 390, 844 ].freeze
  DESKTOP = [ 1280, 800 ].freeze

  setup { town_square }
  teardown { page.current_window.resize_to(*DESKTOP) }

  test "a visitor enters Kenney Tiny, chooses a character and walks around" do
    enter_tiny_as "Alice", character: "Wizard"

    assert_selector "[data-testid=roster-count]", text: "1 online"
    assert_selector "#kt-roster li.kt-roster__self", text: "Alice (you)"
    assert_equal "10,7", tiny_cell
    assert_equal "wizard", tiny_player("Alice").character

    tiny_walk :arrow_right
    moved_to = tiny_cell
    assert_selector "#kt-roster li[data-username=Alice][data-cell='#{moved_to}']"
    wait_until { tiny_player("Alice").x.round != 10 }

    # Coming back later keeps the character and position.
    visit root_path
    go_into_tiny_town
    assert_tiny_ready # the pre-join check is once per browser session
    assert_equal moved_to, tiny_cell
  end

  test "the world has keyboard focus and says where you are" do
    enter_tiny_as "Alice", character: "Knight"
    canvas = tiny_canvas
    assert_equal "Town Square. Use the arrow keys or W A S D to walk, F to open things and read signs, and plus or minus to zoom. The menu lists places to go.", canvas["aria-label"]
    assert evaluate_script("document.activeElement === document.querySelector('#kt-game canvas')"), "the world should have focus on arrival"
    assert_announced "You're in Town Square. Nobody else is here yet."

    zoom = find("#kt-game")["data-zoom"].to_i
    press "+"
    assert_selector "#kt-game[data-zoom='#{zoom + 1}']"
    click_on "Zoom out"
    assert_selector "#kt-game[data-zoom='#{zoom}']"
  end

  test "the action button opens a chest next to you, and a claimed name keeps the coins and the weapon" do
    data = town_square.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:90", "x" => 10, "z" => 8, "blocks" => true, "layer" => "standing" } # just below the spawn
    town_square.update!(map_data: data)
    Framework::Dice.rng = Struct.new(:value) { def rand = value }.new(0.0) # the likeliest find: 20 coins, and the first weapon
    claimed("Alice")

    enter_tiny_as "Alice", character: "Knight", password: "hunter2hunter2"
    assert_selector "[data-testid=action-prompt]", text: /F\s+Open the chest/
    assert_accessible within: "[data-testid=action-prompt]"
    assert_no_selector "[data-testid=inventory]", visible: true, wait: 0
    press "f"
    assert_selector "[data-testid=action-prompt]", text: "You found 20 coins and a hammer in the chest!"
    assert_announced "You found 20 coins and a hammer in the chest!"
    wait_until { tiny_player("Alice").coins == 20 }

    # The hammer is held at once (empty hands), and shows in the inventory.
    find("button[data-testid=inventory][aria-label='Inventory, holding a hammer']").click
    within "dialog[data-testid=inventory-dialog][open]" do
      assert_selector "h2", text: "Inventory"
      assert_selector "label", text: /Hammer.*5% likelier to hit.*reaches a quarter of a cell further/m
      assert_selector "input[type=radio][value=hammer]:checked"
      choose "Bare hands", allow_label_click: true
    end
    assert_announced "Your hands are empty."
    wait_until { tiny_player("Alice").wielding.nil? }
    assert_accessible within: "dialog[data-testid=inventory-dialog]"
    emulate_media "dark"
    assert_accessible within: "dialog[data-testid=inventory-dialog]"
    within("dialog[data-testid=inventory-dialog]") { click_on "Close" }
    assert_selector "button[data-testid=inventory][aria-label=Inventory]"

    visit new_kenneytiny_character_path
    assert_selector "[data-testid=coins]", text: "Coins: 20"
    assert_selector "[data-testid=weapons]", text: /Weapons:\s+Hammer/
    assert_accessible within: "[data-testid=weapons]"
  ensure
    Framework::Dice.reset!
  end

  test "reading a dynamic sign and pinning a note: a themed, accessible dialog" do
    data = town_square.map_data.deep_dup
    data["objects"] << { "tile" => "town:83", "x" => 10, "z" => 8, "blocks" => true, "layer" => "standing",
                         "sign" => { "text" => "Notice board\nLeave a note for the team", "dynamic" => true } }
    town_square.update!(map_data: data)
    claimed("Alice")

    enter_tiny_as "Alice", character: "Knight", password: "hunter2hunter2"
    assert_selector "[data-testid=action-prompt]", text: /F\s+Read the signpost/
    press "f"
    within "dialog[data-testid=sign][open]" do
      assert_selector "h2", text: "Signpost"
      assert_text "Leave a note for the team"
      assert_text "No note yet."
      fill_in "Your note (replaces this one)", with: "Standup moved to 10:30"
      click_on "Pin note"
      assert_selector ".mt-sign__note", text: "Standup moved to 10:30"
      assert_selector ".mt-sign__byline", text: /\AAlice, /
    end
    assert_accessible within: "dialog[data-testid=sign]"
    emulate_media "dark"
    assert_accessible within: "dialog[data-testid=sign]"
    emulate_media "light"

    press :escape
    assert_no_selector "dialog[data-testid=sign][open]"
    assert evaluate_script("document.activeElement === document.querySelector('#kt-game canvas')"), "focus goes back to the world"
    assert_equal "Standup moved to 10:30", Kenneytiny::SignNote.last.text
  end

  test "two people up for a fight in an arena: a hit costs a heart, and both hear about it" do
    arena = make_space("arena", template: "empty", world: Kenneytiny)
    arena.update!(combat_allowed: true)
    arena.home_map.update!(video_mode: "explicit") # no proximity call, whose announcement would talk over the fight's
    Framework::Dice.rng = Struct.new(:value) { def rand = value }.new(0.0) # every swing in reach lands
    { "Rae" => [ 5, 5, Math::PI / 2 ], "Bo" => [ 6, 5, 0.0 ] }.each do |name, (x, z, facing)|
      claimed(name)
      player = Kenneytiny::Player.for(username(name))
      player.update!(character: "wizard", map: arena.home_map, x: x, z: z, facing: facing) # Rae faces Bo, next to her
      player.switch_combat(true)
    end

    using_session(:bo) do
      log_in_as "Bo", password: "hunter2hunter2"
      visit kenneytiny_space_path(arena)
      tiny_join
    end
    using_session(:rae) do
      log_in_as "Rae", password: "hunter2hunter2"
      visit kenneytiny_space_path(arena)
      tiny_join
      assert_selector "#kt-roster li[data-username=Bo] .mt-roster__fighter svg[data-icon=sword]", visible: :all
      assert_match "Space or right-click to attack.", tiny_canvas["aria-label"]
      press :space
      assert_announced "You hit Bo. Bo has 4 of 5 hearts."
    end
    using_session(:bo) do
      assert_announced "Rae hit you. You have 4 of 5 hearts."
      assert_selector "[data-testid=hearts][aria-label='You have 4 of 5 hearts']"
      assert_accessible within: "[data-testid=hearts]"
      assert_accessible within: "[data-testid=attack]"
    end
    assert_equal 4, tiny_player("Bo").hearts
  ensure
    Framework::Dice.reset!
  end

  test "a sword lying about: take it, and others see you holding it" do
    data = town_square.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:104", "x" => 10, "z" => 8, "blocks" => false, "layer" => "standing" } # just below the spawn
    town_square.update!(map_data: data)
    claimed("Alice")

    enter_tiny_as "Alice", character: "Knight", password: "hunter2hunter2"
    assert_selector "[data-testid=action-prompt]", text: /F\s+Take the sword/
    press "f"
    assert_announced "You took the sword!"
    assert_selector "button[data-testid=inventory][aria-label='Inventory, holding a sword']"
    wait_until { tiny_player("Alice").wielding == "sword" }
    press "f"
    assert_announced "You already have a sword."
  end

  test "a mouse user clicks a chest across the square to walk up and open it" do
    data = town_square.map_data.deep_dup
    data["objects"] << { "tile" => "dungeon:90", "x" => 13, "z" => 7, "blocks" => true, "layer" => "standing" }
    town_square.update!(map_data: data)

    enter_tiny_as "Zed", character: "Knight"
    # The whole 20 x 14 square fits the screen, so it's centred: its middle,
    # (9.5, 6.5), is the canvas's. CSS pixels per cell = zoom x 16.
    tile = find("#kt-game")["data-zoom"].to_i * 16
    click_at tiny_canvas, dx: 3.5 * tile, dy: 0.5 * tile
    assert_selector "[data-testid=action-prompt]", text: "Claim your name to keep things you find.", wait: 15
  end

  test "clicking the ground walks you there" do
    enter_tiny_as "Alice", character: "Knight"
    start = tiny_cell
    click_at tiny_canvas, dx: -150, dy: 0 # about three tiles to your left
    assert_no_selector "#kt-game[data-self-cell='#{start}']", wait: 15
    wait_until(timeout: 10) { tiny_cell.split(",").first.to_i <= 8 }
  end

  test "two players see each other arrive, move and leave" do
    using_session(:alice) { enter_tiny_as "Alice", character: "Princess" }
    using_session(:bob) do
      enter_tiny_as "Bob", character: "Viking"
      assert_selector "[data-testid=roster-count]", text: "2 online"
      assert_selector "#kt-roster li[data-username=Alice]"
    end

    using_session(:alice) do
      assert_selector "#kt-roster li[data-username=Bob]"
      assert_announced "Bob joined Town Square."
      tiny_walk :arrow_left
    end
    alice_cell = using_session(:alice) { tiny_cell }

    using_session(:bob) do
      assert_selector "#kt-roster li[data-username=Alice][data-cell='#{alice_cell}']", wait: 10
      visit root_path
    end

    using_session(:alice) do
      assert_selector "[data-testid=roster-count]", text: "1 online", wait: 10
      assert_announced "Bob left Town Square."
    end
  end

  test "the Shop: through the stone house's door, buy a dagger from the blacksmith, across the counter" do
    claimed("Alice")
    enter_tiny_as "Alice", character: "Knight", password: "hunter2hunter2"
    tiny_player("Alice").update!(coins: 450)

    find(".kt-portal", text: "Shop").click # walks you through the door
    assert_current_path "/kenneytiny/spaces/town/maps/shop?from=town-square", wait: 30
    assert_tiny_ready
    assert_equal "6,6", tiny_cell
    3.times { tiny_walk :arrow_up } # up to the counter
    assert_equal "6,3", tiny_cell
    assert_selector "[data-testid=action-prompt]", text: /F\s+Shop with the blacksmith/
    press "f"

    within "dialog[data-testid=shop-dialog][open]" do
      assert_selector "h2", text: "Shop"
      assert_selector ".mt-shop__coins", text: "450"
      assert_selector "button[aria-label='Buy the sword for 800 coins'][aria-disabled=true]"
      click_on "Buy the dagger for 400 coins"
      assert_selector ".mt-shop__coins", text: "50"
      assert_selector ".mt-shop__item", text: /Dagger.*Owned/m
    end
    assert_announced "You bought the dagger. You have 50 coins left."
    assert_accessible within: "dialog[data-testid=shop-dialog]"
    press :escape
    assert_selector "button[data-testid=inventory][aria-label='Inventory, holding a dagger']"
    assert_equal [ 50, %w[ dagger ] ], [ tiny_player("Alice").coins, tiny_player("Alice").weapons ]
  end

  test "the wooden house's door leads into the Cottage" do
    enter_tiny_as "Alice", character: "Knight"
    find(".kt-portal", text: "Cottage").click
    assert_current_path "/kenneytiny/spaces/town/maps/cottage?from=town-square", wait: 30
    assert_tiny_ready
    assert_selector ".kt-hud__map", text: "Cottage"
  end

  test "moderators give themselves every weapon and coins from the inventory" do
    Kenneytiny::Moderator.grant!(claimed("Alice"))
    enter_tiny_as "Alice", character: "Knight", password: "hunter2hunter2"
    find("button[data-testid=inventory][aria-label=Inventory]").click
    within "dialog[data-testid=inventory-dialog][open]" do
      click_on "Give me every weapon"
      assert_selector "input[type=radio][value=wand]", visible: :all
      click_on "Give me 1,000 coins"
    end
    assert_announced "You gave yourself 1,000 coins."
    assert_accessible within: "dialog[data-testid=inventory-dialog]"
    wait_until { tiny_player("Alice").coins == 1000 }
    assert_equal Kenneytiny::Weapons.kinds.sort, tiny_player("Alice").weapons.sort
  end

  test "portals lead down to the Dungeon and back up" do
    enter_tiny_as "Alice", character: "Ranger"

    click_on "Menu"
    click_on "Go to"
    click_on "Go to Dungeon"
    assert_current_path "/kenneytiny/spaces/town/maps/dungeon?from=town-square", wait: 15
    assert_tiny_ready
    assert_selector ".kt-hud__map", text: "Dungeon"
    assert_equal "7,7", tiny_cell # two cells in, clear of the door's label

    find(".kt-portal", text: "Town Square").click # walks you through the door
    assert_current_path "/kenneytiny/spaces/town/maps/town-square?from=dungeon", wait: 30
    assert_tiny_ready
    assert_equal "16,10", tiny_cell
  end

  { "light, desktop" => [ "light", DESKTOP ], "dark, phone" => [ "dark", PHONE ] }.each do |label, (scheme, size)|
    test "axe finds no WCAG A/AA violations in Kenney Tiny (#{label})" do
      page.current_window.resize_to(*size)
      emulate_media(scheme)

      log_in_as "Alice"
      assert_accessible # the world list, with Kenney Tiny in it
      click_on "Enter Kenney Tiny"
      assert_selector "h1", text: "Kenney Tiny"
      assert_accessible # the Spaces page
      click_on "Enter Kenney Tiny Town"
      assert_selector "h1", text: "Choose your character"
      assert_accessible
      choose "Elder", allow_label_click: true
      click_on "Enter Kenney Tiny"
      assert_selector "dialog[open]", text: "Ready to join", wait: TINY_LOAD
      assert_accessible # the pre-join check
      click_on "Join without camera and mic"
      assert_tiny_ready
      assert_accessible
      click_on "Chat"
      assert_selector "#mt-chat:not([hidden])"
      assert_accessible
      click_on "Close chat"

      click_on "Menu"
      assert_accessible
      click_on "Go to"
      assert_accessible # the drilled-in page
    end
  end

  test "two players chat in the map's room" do
    using_session(:alice) { enter_tiny_as "Alice", character: "Princess" }
    using_session(:bob) do
      enter_tiny_as "Bob", character: "Viking"
      open_chat
      open_room "Town Square"
      say "hello from the square"
    end
    using_session(:alice) do
      assert_selector "[data-testid=chat-button] .mt-chat-badge", text: "1", wait: 10
      open_chat
      open_room "Town Square"
      assert_selector ".mt-chat__message", text: "hello from the square"
    end
    assert_equal 1, Kenneytiny::ChatMessage.count
  end

  test "click-to-call in Town Square: both see each other's video" do
    using_session(:alice) { enter_tiny_as "Alice", character: "Princess", media: :with_media }
    using_session(:bob) { enter_tiny_as "Bob", character: "Viking", media: :with_media }

    using_session(:alice) do
      assert_equal "explicit", find("#kt-game")["data-video-mode"]
      click_on "Call Bob", wait: 10
      assert_selector tile("Bob"), wait: CONNECT
      assert_accessible
    end
    using_session(:bob) do
      assert_selector tile("Alice"), wait: CONNECT
      assert_selector "#kt-roster li[data-username=Alice]", text: "On call"
    end
  end

  test "a moderator edits a map and the people on it see the change" do
    claimed = User.create!(username: "Mod", password: "hunter2hunter2")
    Kenneytiny::Moderator.grant!(claimed)
    using_session(:pat) { enter_tiny_as "Pat", character: "Knight" }

    using_session(:mod) do
      enter_tiny_as "Mod", character: "Wizard", password: "hunter2hunter2"
      click_on "Menu"
      click_on "World moderator"
      click_on "Edit this map"
      assert_selector "#kt-editor[data-ready=true]", wait: TINY_LOAD
      assert_accessible

      click_on "Settings"
      fill_in "Name", with: "The Square"
      within("dialog[open]") { click_on "Apply" }
      assert_selector "[data-editor-state]", text: "Unsaved changes"

      # Any tile can be picked from the whole sheet; a named one by searching.
      click_on "Whole sheet"
      assert_selector ".kt-editor__list[data-view=sheet] [data-brush='town:131']"
      fill_in "Search tiles and stamps", with: "mushrooms"
      find("[data-brush='town:29']").click
      assert_selector "[data-palette-current]", text: "Mushrooms (object)"
      find("#kt-editor canvas").click
      assert_selector "[data-editor-state]", text: "Unsaved changes"
      # Mushrooms lie flat under people by default; the inspector can change that.
      assert_select "How Mushrooms is drawn", selected: "Under people"
      select "Over people", from: "How Mushrooms is drawn"
      assert_announced "Drawn over people."

      click_on "Save"
      assert_selector "[data-editor-state]", text: "Saved", wait: 10
    end
    assert_equal "The Square", town_square.reload.name
    assert_includes town_square.map_data["objects"].select { it["tile"] == "town:29" }.map { it["layer"] }, "overhead"

    using_session(:pat) do
      assert_selector ".kt-hud__map", text: "The Square", wait: 10
      assert_announced "The Square was just changed by a moderator."
    end
  end
end
