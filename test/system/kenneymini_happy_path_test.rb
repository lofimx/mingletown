require "application_system_test_case"

# Acceptance tests: the happy path of the Kenney Mini world inside Mingle Town,
# driven through a real (headless) browser with WebGL.
class KenneyminiHappyPathTest < ApplicationSystemTestCase
  WORLD_LOAD = 60 # seconds; SwiftShader + ~60 GLB downloads on a cold Vite build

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
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_equal moved_to, self_cell
    assert_equal "character-knight", player("Alice").character
  end

  test "two players see each other arrive, move and leave" do
    using_session(:alice) { enter_world_as "Alice", character: "Female a" }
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
    using_session(:alice) { enter_world_as "Alice", character: "Female a" }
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
      assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    end
  end

  private

  def log_in_as(name, password: nil)
    visit root_path
    fill_in "Name", with: name
    fill_in "Password (only for claimed names)", with: password if password
    click_on "Enter"
  end

  def enter_world_as(name, character:)
    log_in_as name
    assert_selector "h1", text: "Choose a world"
    click_on "Enter Kenney Mini"
    assert_selector "h1", text: "Choose your character"
    choose character, allow_label_click: true
    click_on "Enter Kenney Mini"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_selector "#km-roster li[data-username=#{name}]", wait: 10
  end

  def self_cell = find("#km-game")["data-self-cell"]

  # Holds a movement key until the player has moved to another cell.
  #
  # Press and release are separate actions with real waiting in between: inside
  # a single Selenium action chain, headless Chrome doesn't run animation frames
  # during a pause. Waiting for the cell to change (instead of a fixed duration)
  # keeps this reliable on slow CI renderers.
  def walk(key)
    start = self_cell
    page.driver.browser.action.key_down(key).perform
    assert_no_selector "#km-game[data-self-cell='#{start}']", wait: 15
  ensure
    page.driver.browser.action.key_up(key).perform
    sleep 0.5 # let the final "came to rest" position report land (MoveReporter throttles to 100 ms)
  end

  def player(name) = Kenneymini::Player.find_by!(username_key: name.downcase)

  def wait_until(timeout: 5)
    deadline = Time.current + timeout
    until yield
      raise "condition not met within #{timeout}s" if Time.current > deadline
      sleep 0.1
    end
  end
end
