require "application_system_test_case"

# The character picker (Menu › Change character; newcomers are given a
# character at random): nothing pre-selected before you have one, your
# character pre-selected afterwards, and picking the selected one again joins.
class KenneyminiCharacterPickerTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup { plaza }

  test "without a character yet, nothing is selected, it can't be sent empty, and picking a card twice joins" do
    log_in_as "Alice"
    assert_selector "h1", text: "Choose a world"
    visit new_kenneymini_character_path(back: "/kenneymini/spaces/town")
    assert_selector "h1", text: "Choose your character"
    assert_no_selector "input[name=character]:checked", visible: :all

    click_on "Enter Kenney Mini" # blocked by the browser: the group is required
    assert_selector "h1", text: "Choose your character"

    card("Knight").click
    assert_selector "input[value=character-knight]:checked", visible: :all
    assert_selector "h1", text: "Choose your character" # the first pick only selects
    card("Knight").click
    join :without_media
    assert_equal "character-knight", player("Alice").character
  end

  test "returning players see their character selected; switching takes two picks of the new one" do
    enter_world_as "Alice", character: "Knight"
    click_on "Menu"
    click_on "Change character"
    assert_selector "input[value=character-knight]:checked", visible: :all

    card("Robot").click
    assert_selector "h1", text: "Choose your character"
    card("Robot").click
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_selector "[data-testid=menu-button] img[src$='character-robot.png']"
  end

  test "Space on the selected character joins, from the keyboard" do
    Kenneymini::Player.for(username("Alice")).update!(character: "character-robot")
    log_in_as "Alice"
    assert_selector "h1", text: "Choose a world" # logged in before visiting directly
    visit new_kenneymini_character_path(back: "/kenneymini/spaces/town") # returning players skip the picker unless they ask for it (the menu passes back)
    find("input[value=character-robot]", visible: :all).send_keys(:space)
    join :without_media
  end

  private

  def card(label) = find("label.km-picker__option", text: label)
end
