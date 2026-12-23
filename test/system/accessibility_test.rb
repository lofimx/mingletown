require "application_system_test_case"

# WCAG 2.2 AA checks (see doc/bort/accessibility.md): axe-core on every page and
# HUD state in both colour schemes and at desktop and phone widths, plus the
# keyboard and screen-reader behaviour axe can't see.
class AccessibilityTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  PHONE = [ 390, 844 ].freeze
  DESKTOP = [ 1280, 800 ].freeze

  setup do
    plaza
    Kenneymini::Player.for(username("Carol")).update!(character: "character-worker") # known, offline: for @name suggestions
  end
  teardown { page.current_window.resize_to(*DESKTOP) }

  # One light and one dark pass; between them every scheme and width is covered.
  { "light, desktop" => [ "light", DESKTOP ], "dark, phone" => [ "dark", PHONE ] }.each do |label, (scheme, size)|
    test "axe finds no WCAG A/AA violations on any page or HUD state (#{label})" do
      page.current_window.resize_to(*size)
      emulate_media(scheme)

      visit root_path
      assert_accessible
      log_in_fresh "Alice" # a new name: the Welcome room
      assert_current_path "/kenneymini/spaces/town/maps/welcome", wait: 10
      assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
      assert_accessible
      press :space # the sign by the spawn
      assert_selector "dialog[data-testid=sign][open] a", text: "Choose a world"
      assert_accessible
      press :escape

      talk_to_security
      assert_selector "[data-testid=media-prompt][open] button[aria-pressed=true][aria-label='Camera: on']", wait: 10
      assert_accessible # the camera prompt
      click_on "Join call"
      assert_selector tile("Security")
      assert_selector "[data-testid=npc-words]", text: "not a real person"
      assert_accessible # Security's call: both tiles and what they say

      visit worlds_path
      assert_accessible
      visit settings_path
      assert_accessible
      visit new_kenneymini_character_path(back: "/kenneymini/spaces/town")
      assert_accessible

      visit "/kenneymini/spaces/town/maps/plaza"
      assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
      assert_accessible
      turn_on_media
      within(".mt-controls") { click_on "Camera: on" } # the call bar with a red "off" button
      assert_selector ".mt-controls button[aria-label='Camera: off']"
      assert_accessible

      click_on "Menu"
      assert_accessible
      click_on "Go to"
      assert_accessible # the drilled-in page
      press :escape

      open_chat
      assert_accessible
      open_room "Everyone"
      composer.send_keys("hi @Ca")
      assert_selector ".mt-autocomplete li", text: "@Carol"
      assert_accessible
      click_on "Back to rooms"
      click_on "New message"
      fill_in "Send a direct message to", with: "@ca"
      assert_selector ".mt-autocomplete li", text: "@Carol"
      assert_accessible
      click_on "Close chat"

      click_on "Audio and video settings" # the call bar's button
      assert_selector "dialog[open]", text: "Audio and video"
      assert_accessible
      within("dialog[open]") { click_on "Done" }

      click_on "Menu"
      click_on "Account settings"
      click_on "Test camera and microphone"
      assert_selector "[data-device-settings] select"
      assert_accessible # Settings with the device panel and Kenney Mini's switches
    end
  end

  test "account recovery pages pass axe: Forgot password, the email section and the reset form" do
    bea = User.create!(username: "Bea", password: "hunter2hunter2", email: "bea@example.com")
    { "light" => DESKTOP, "dark" => PHONE }.each do |scheme, size|
      page.current_window.resize_to(*size)
      emulate_media(scheme)
      visit root_path
      assert_no_link "Forgot your password?" # only beside a claimed name's password box
      fill_in "Name", with: "Bea"
      click_on "Forgot your password?"
      assert_selector "h1", text: "Forgot your password?"
      assert_accessible
      visit edit_password_reset_path(bea.password_reset_token)
      assert_selector "h1", text: "New password for Bea"
      assert_accessible
    end

    log_in_as "Bea", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"
    visit settings_path
    assert_selector "[data-email-status]", text: "not confirmed yet"
    assert_accessible
  end

  test "the camera prompt is modal: it starts at its heading, keeps focus inside, and Escape joins without camera and mic" do
    log_in_fresh "Alice"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    talk_to_security
    assert_selector "[data-testid=media-prompt][open]", wait: 10
    assert_equal "Turn on your camera and mic for your call with Security?", evaluate_script("document.activeElement.textContent")

    12.times do
      press :tab
      # Past the last control, Chrome moves focus to its own UI (the body, headless), never to the page behind.
      assert evaluate_script("document.activeElement === document.body || document.activeElement.closest('dialog.mt-prejoin') !== null"),
        "focus reached the page behind the camera prompt"
    end
    press :escape
    assert_no_selector "[data-testid=media-prompt]"
    assert_selector tile("Security") # the call goes on, without your camera and mic
    assert_selector ".mt-controls button[aria-label='Camera: off']"
    assert_equal "km-canvas", evaluate_script("document.activeElement.className"), "focus goes back to the world"
  end

  test "the world is a labelled, focusable application you can walk in with the arrow keys" do
    enter_world_as "Alice", character: "Knight"
    canvas = find("canvas.km-canvas")
    assert_equal "application", canvas["role"]
    assert_match(/\APlaza\. Use the arrow keys to walk, and Space to open things, read signs and talk\./, canvas["aria-label"])

    assert_equal "0", canvas["tabindex"]
    assert_equal "km-canvas", evaluate_script("document.activeElement.className"), "joining starts keyboard users in the world"
    start = self_cell
    walk :arrow_right
    refute_equal start, self_cell
    assert_announced "You're in Plaza. Nobody else is here yet."
  end

  test "W A S D is off until turned on in Settings, and the choice is remembered; arrows always walk" do
    enter_world_as "Alice", character: "Knight"
    start = self_cell
    key_down "d"
    sleep 1
    key_up "d"
    assert_equal start, self_cell, "D doesn't walk while letter keys are off (the default)"
    walk :arrow_right
    assert_match(/Use the arrow keys to walk, and Space to open things/, find("canvas.km-canvas")["aria-label"])

    click_on "Menu"
    click_on "Account settings"
    assert_selector "[data-world-settings=kenneymini] [role=switch][aria-checked=false]", text: "Walk with W A S D keys"
    within("[data-world-settings=kenneymini]") { find("[role=switch]", text: "Walk with W A S D keys").click }
    # It's a per-browser setting every world reads, so every world's copy of the switch follows.
    assert_selector "[role=switch][aria-checked=true]", text: "Walk with W A S D keys", count: World.all.size
    click_on "Back to Kenney Mini"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD

    walk "d"
    assert_match(/Use the arrow keys or W A S D to walk, and F to open things/, find("canvas.km-canvas")["aria-label"])

    visit settings_path
    assert_selector "[data-world-settings=kenneymini] [role=switch][aria-checked=true]", text: "Walk with W A S D keys" # remembered
  end

  test "the menu's Go to list takes a portal without finding it on the map" do
    meeting_room
    enter_world_as "Alice", character: "Knight"
    go_to "Meeting Room"
    assert_current_path(%r{/kenneymini/spaces/town/maps/meeting-room}, wait: 30)
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_announced "You're in Meeting Room."
    click_on "Menu"
    click_on "Go to"
    assert_button "Go to Plaza"
  end

  test "screen readers hear who arrives and leaves" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      assert_announced "You're in Plaza with Alice."
    end
    using_session(:alice) { assert_announced "Bob joined Plaza." }
    using_session(:bob) { visit worlds_path }
    using_session(:alice) { assert_announced "Bob left Plaza." }
  end

  test "focus returns to the call bar's settings button after the audio & video dialog" do
    enter_world_as "Alice", character: "Knight"
    click_on "Audio and video settings"
    within("dialog[open]") { click_on "Done" }
    assert_equal "Audio and video settings", evaluate_script("document.activeElement.getAttribute('aria-label')")
  end

  test "the character picker shows keyboard focus and a selected state that isn't colour alone" do
    log_in_as "Alice"
    assert_selector "h1", text: "Choose a world"
    visit new_kenneymini_character_path(back: "/kenneymini/spaces/town")
    choose "Knight", allow_label_click: true
    knight = find("label.km-picker__option", text: "Knight")
    assert_equal "800", evaluate_script("getComputedStyle(arguments[0].querySelector('span')).fontWeight", knight)
    assert_equal "\"✓\" / \"\"", evaluate_script("getComputedStyle(arguments[0], '::after').content", knight)

    find("input[value=character-knight]", visible: :all).send_keys(:right) # keyboard moves to the next card
    focused_card = evaluate_script("document.activeElement.closest('label')")
    refute_equal "none", evaluate_script("getComputedStyle(arguments[0]).outlineStyle", focused_card)
  end
end
