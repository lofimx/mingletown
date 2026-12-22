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
    go_into_town
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD # no pre-join: remembered for the session
    assert_equal moved_to, self_cell
    assert_equal "character-knight", player("Alice").character
  end

  test "the action button opens a chest next to you" do
    data = plaza.map_data.deep_dup
    data["objects"] << { "pack" => "dungeon", "model" => "chest", "x" => 9, "z" => 10, "rot" => 0, "blocks" => true } # just below where you arrive
    plaza.update!(map_data: data)
    Framework::Dice.rng = Struct.new(:value) { def rand = value }.new(0.0) # the likeliest find: 20 coins
    claimed("Alice")

    log_in_as "Alice", password: "hunter2hunter2"
    go_into_town
    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"
    join :without_media
    assert_equal "9,9", self_cell
    assert_selector "[data-testid=action-prompt]", text: /F\s+Open the chest/
    press "f"
    assert_selector "[data-testid=action-prompt]", text: "You found 20 coins and a sword in the chest!"
    wait_until { player("Alice").coins == 20 }
    assert_selector "button[data-testid=inventory][aria-label='Inventory, holding a sword']"
  ensure
    Framework::Dice.reset!
  end

  test "the Shop in the Plaza's tent: its shopkeeper sells a sword across the counter" do
    claimed("Alice")
    log_in_as "Alice", password: "hunter2hunter2"
    go_into_town
    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"
    join :without_media
    player("Alice").update!(coins: 900)

    go_to "Shop"
    assert_current_path "/kenneymini/spaces/town/maps/shop?from=plaza", wait: 30
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_equal "4,5", self_cell
    # In front of the counter, facing it (arrow keys walk the isometric screen's diagonals here).
    player("Alice").update!(x: 4, z: 3, facing: Math::PI)
    visit "/kenneymini/spaces/town/maps/shop"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_selector "[data-testid=action-prompt]", text: /F\s+Shop with the shopkeeper/
    press "f"
    within "dialog[data-testid=shop-dialog][open]" do
      click_on "Buy the sword for 800 coins"
      assert_selector ".mt-shop__coins", text: "100"
    end
    assert_announced "You bought the sword. You have 100 coins left."
    press :escape
    assert_selector "button[data-testid=inventory][aria-label='Inventory, holding a sword']"
    assert_equal [ 100, %w[ sword ] ], [ player("Alice").coins, player("Alice").weapons ]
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
      # Refused: by the form, if its password box opened before Enter, or by the server.
      assert_selector "[role=alert]", text: /Enter this name's password|already been claimed/

      log_in_as "carol", password: "hunter2hunter2"
      assert_selector "[data-testid=current-name]", text: "Carol"
      go_into_town
      choose "Worker", allow_label_click: true
      click_on "Enter Kenney Mini"
      join :without_media
    end
  end
end
