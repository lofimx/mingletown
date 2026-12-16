require "application_system_test_case"

# The world's hamburger menu (character icon + exit), on desktop and phone sizes.
class KenneyminiMenuTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup { plaza }

  test "the menu shows your character, changes character, and closes with Escape without moving you" do
    enter_world_as "Alice", character: "Knight"
    assert_selector "[data-testid=menu-button] img[src$='character-knight.png']"

    click_on "Menu"
    within("#km-menu") do
      assert_text "Alice"
      assert_text "Knight · Plaza"
      assert_link "Change character"
      assert_link "Account settings"
      assert_no_text "Audio & video settings" # moved to Settings (the call bar still has its own button)
      assert_no_text "DM notifications"
      assert_no_text "Walk with W A S D keys"
      assert_no_button "World moderator" # moderators only
      assert_link "Leave Kenney Mini"
    end

    # Opening the menu focuses its first item; keys then go to the menu, not to walking.
    assert_equal "places", evaluate_script("document.activeElement.dataset.submenu") # "Go to ›" comes first
    start = self_cell
    page.driver.browser.action.send_keys(:arrow_right, :arrow_right).perform
    sleep 0.5
    assert_equal start, self_cell
    page.driver.browser.action.send_keys(:escape).perform
    assert_no_selector "#km-menu", visible: true
    assert_equal "Menu", evaluate_script("document.activeElement.getAttribute('aria-label')")

    click_on "Menu"
    click_on "Change character"
    assert_selector "h1", text: "Choose your character"
  end

  test "leaving from the menu returns to Mingle Town, and others see you go" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      click_on "Menu"
      click_on "Leave Kenney Mini"
      assert_selector "h1", text: "Choose a world"
    end
    using_session(:alice) { assert_no_selector "#km-roster li[data-username=Bob]", wait: 10 }
  end

  test "Go to › drills into the destinations; Back returns with focus on Go to; it reopens on the main page" do
    meeting_room
    enter_world_as "Alice", character: "Knight"
    click_on "Menu"
    click_on "Go to"
    within("#km-menu") do
      assert_selector "h2", text: "Go to"
      assert_no_link "Change character"
      assert_equal "Go to Meeting Room", evaluate_script("document.activeElement.textContent.trim()")
      click_on "Back"
      assert_link "Change character"
    end
    assert_equal "places", evaluate_script("document.activeElement.dataset.submenu")

    click_on "Go to"
    page.driver.browser.action.send_keys(:escape).perform
    assert_no_selector "#km-menu", visible: true
    click_on "Menu"
    within("#km-menu") { assert_link "Change character" }
  end

  test "World moderators get a World moderator › submenu with the editor links" do
    Kenneymini::Moderator.grant!(User.create!(username: "Mod", password: "hunter2hunter2"))
    log_in_as "Mod", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"
    go_into_town
    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"
    join :without_media
    click_on "Menu"
    click_on "World moderator"
    within("#km-menu") do
      assert_selector "h2", text: "World moderator"
      assert_link "Edit this map", href: "/kenneymini/spaces/town/editor/maps/plaza/edit"
      assert_link "Edit maps", href: "/kenneymini/spaces/town/editor"
      assert_link "Space settings", href: "/kenneymini/spaces/town/settings"
    end
  end

  test "Account settings has the moved preferences, and links back to the world" do
    enter_world_as "Alice", character: "Knight", media: :with_media
    click_on "Menu"
    click_on "Account settings"
    assert_selector "h1", text: "Settings"
    assert_selector "[role=switch]", text: "Walk with W A S D keys"
    assert_selector "[role=switch]", text: "DM notifications"
    click_on "Test camera and microphone"
    within("[data-device-settings]") do
      assert_select "Microphone"
      assert_select "Camera"
      assert_no_button "Test camera and microphone"
      click_on "Stop test"
      assert_button "Test camera and microphone"
      assert_no_select "Camera"
    end
    click_on "Back to Kenney Mini"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD # the join choice is remembered for this browser session
  end

  test "on a phone, the player list starts collapsed and the menu opens as a bottom sheet" do
    page.current_window.resize_to(390, 844)
    enter_world_as "Alice", character: "Knight"
    assert_no_selector "details.km-roster[open]"
    assert_no_selector ".km-menu-button__name", visible: true # just the icon on phones

    click_on "Menu"
    sheet = find("#km-menu")
    rect = evaluate_script("JSON.stringify(document.getElementById('km-menu').getBoundingClientRect())").then { JSON.parse(it) }
    viewport = evaluate_script("[window.innerWidth, window.innerHeight]")
    assert_in_delta viewport[0], rect["width"], 1, "full width"
    assert_in_delta viewport[1], rect["bottom"], 2, "anchored to the bottom"
    within(sheet) { click_on "Leave Kenney Mini" }
    assert_selector "h1", text: "Choose a world"
  ensure
    page.current_window.resize_to(1280, 800)
  end
end
