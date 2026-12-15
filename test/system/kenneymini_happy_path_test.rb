require "application_system_test_case"

# Acceptance tests: the happy path of the Kenney Mini world inside Mingle Town,
# driven through a real (headless) browser with WebGL.
class KenneyminiHappyPathTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup { plaza }

  test "a visitor picks a name, enters Kenney Mini, chooses a character and walks around" do
    enter_world_as "Alice", character: "Knight"

    assert_selector "[data-testid=roster-count]", text: "1 online"
    assert_selector "#km-roster li[data-username=Alice]"
    assert_equal "9,9", self_cell

    walk :arrow_right
    moved_to = self_cell
    assert_selector "#km-roster li[data-username=Alice][data-cell='#{moved_to}']"
    wait_until { player("Alice").x.round != 9 }

    # Coming back later keeps the character and position.
    visit root_path
    click_on "Enter Kenney Mini"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD # no pre-join: remembered for the session
    assert_equal moved_to, self_cell
    assert_equal "character-knight", player("Alice").character
  end

  test "two players see each other arrive, move and leave" do
    using_session(:alice) { enter_world_as "Alice", character: "Lofstrand" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      assert_selector "[data-testid=roster-count]", text: "2 online"
      assert_selector "#km-roster li[data-username=Alice]"
    end

    using_session(:alice) do
      assert_selector "#km-roster li[data-username=Bob]"
      walk :arrow_left
    end
    alice_cell = using_session(:alice) { self_cell }

    using_session(:bob) do
      assert_selector "#km-roster li[data-username=Alice][data-cell='#{alice_cell}']", wait: 10
      visit root_path # leave the world
    end

    using_session(:alice) do
      assert_selector "[data-testid=roster-count]", text: "1 online", wait: 10
      assert_no_selector "#km-roster li[data-username=Bob]"
    end
  end

  test "a name that is online can't be taken by someone else" do
    using_session(:alice) { enter_world_as "Alice", character: "Lofstrand" }
    using_session(:impostor) do
      log_in_as "alice"
      assert_selector "[role=alert]", text: "Someone is online with that name"
      assert_no_selector "[data-testid=current-name]"
    end
  end

  test "claiming a name with a password keeps it yours" do
    using_session(:carol) do
      log_in_as "Carol"
      click_on "Settings"
      fill_in "New password (8+ characters)", with: "hunter2hunter2"
      fill_in "Confirm password", with: "hunter2hunter2"
      click_on "Save password"
      assert_selector "[role=status]", text: "Only you can use the name Carol"
      click_on "Log out"
    end

    using_session(:other) do
      log_in_as "carol"
      assert_selector "[role=alert]", text: "That name is claimed"

      log_in_as "carol", password: "hunter2hunter2"
      assert_selector "[data-testid=current-name]", text: "Carol"
      click_on "Enter Kenney Mini"
      choose "Worker", allow_label_click: true
      click_on "Enter Kenney Mini"
      join :without_media
    end
  end
end
