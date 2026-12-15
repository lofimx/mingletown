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
      assert_button "Audio & video settings"
      assert_link "Account settings"
      assert_link "Leave Kenney Mini"
    end

    # Opening the menu focuses its first item; keys then go to the menu, not to walking.
    assert_equal "Go to Meeting Room", evaluate_script("document.activeElement.textContent.trim()") # places come first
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

  test "audio & video settings open from the menu" do
    enter_world_as "Alice", character: "Knight", media: :with_media
    click_on "Menu"
    click_on "Audio & video settings"
    within("dialog[open]") do
      assert_select "Microphone"
      assert_select "Camera"
      click_on "Done"
    end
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
