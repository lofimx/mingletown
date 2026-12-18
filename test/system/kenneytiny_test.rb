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
    assert_equal "Town Square. Use the arrow keys or W A S D to walk, and plus or minus to zoom. The menu lists places to go.", canvas["aria-label"]
    assert evaluate_script("document.activeElement === document.querySelector('#kt-game canvas')"), "the world should have focus on arrival"
    assert_announced "You're in Town Square. Nobody else is here yet."

    zoom = find("#kt-game")["data-zoom"].to_i
    press "+"
    assert_selector "#kt-game[data-zoom='#{zoom + 1}']"
    click_on "Zoom out"
    assert_selector "#kt-game[data-zoom='#{zoom}']"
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
