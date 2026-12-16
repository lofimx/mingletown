require "application_system_test_case"

# Phase 6: moderators edit maps (doc/bort/plans/2026-12-15-5-map-editor.md).
class KenneyminiEditorTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  PASSWORD = "hunter2hunter2".freeze
  PHONE = [ 390, 844 ].freeze
  DESKTOP = [ 1280, 800 ].freeze

  setup do
    meeting_room
    Kenneymini::Moderator.grant!(User.create!(username: "Mod", password: PASSWORD))
    Kenneymini::Player.for(username("Mod")).update!(character: "character-knight")
  end
  teardown { page.current_window.resize_to(*DESKTOP) }

  test "a moderator creates a map, paints, stacks objects, adds a portal, saves, and walks through it" do
    log_in_moderator
    visit kenneymini_space_editor_root_path(town)
    click_on "New map"
    fill_in "Name", with: "Garden"
    fill_in "Address (letters, digits and dashes)", with: "garden"
    fill_in "Width", with: 7
    fill_in "Height", with: 5
    click_on "Create map"
    wait_for_editor
    assert_text "Garden created."

    # Objects stack on a cell: a bench, then a plant on top.
    choose_model "Object", "bench", "skate/bench"
    click_canvas
    assert_equal "3,2", find("#km-editor")["data-cursor"], "the centre of the view is the middle cell"
    assert_announced "Placed Bench (Skate park) at 3, 2."
    choose_model "Object", "plant", "forest/plant"
    click_canvas
    within("[data-editor-inspector]") do
      assert_selector "ol li", count: 2
      assert_selector "ol li:first-child", text: "Bench (Skate park)"
      find("[role=switch][aria-label='Bench (Skate park) blocks walking']").click # benches block by default
      assert_selector "[role=switch][aria-label='Bench (Skate park) blocks walking'][aria-checked=false]"
    end

    # Floors paint by dragging.
    choose_model "Floor", "wood", "shop/floor-wood"
    drag_canvas(dx: -160)
    assert_announced(/Painted \d+ cells\./)

    # A portal to the meeting room.
    click_on "Portal"
    click_canvas(dx: 120, dy: 60)
    within("dialog[open]") do
      select "Meeting Room", from: "Leads to"
      fill_in "Label", with: "Meetings"
      click_on "Save portal"
    end
    assert_selector ".km-portal--tag", text: "→ Meetings"
    assert_selector "[data-editor-state]", text: "Unsaved changes"

    click_on "Save"
    assert_selector "[data-editor-state]", text: "Saved"
    garden = Kenneymini::Map.find_by!(slug: "garden")
    assert_equal [ [ "skate/bench", false ], [ "forest/plant", false ] ], garden.map_data["objects"].map { [ "#{it['pack']}/#{it['model']}", it["blocks"] ] }
    assert garden.map_data["ground"].count { it["model"] == "floor-wood" } >= 2
    assert_equal "meeting-room", garden.map_data["portals"].sole["to"]

    visit kenneymini_space_map_path(town, garden)
    join :without_media
    take_portal "Meetings", to: "meeting-room"
  end

  test "Shift+click flood fills a floor area; the Cell panel collapses to give Models more room" do
    log_in_moderator
    visit edit_kenneymini_space_editor_map_path(town, meeting_room)
    wait_for_editor
    assert_no_selector "[role=switch]", text: "Fill" # only with floors
    choose_model "Floor", "wood", "shop/floor-wood"
    within("[data-editor-palette]") { assert_text "Holding Shift turns Fill on." }

    # Holding Shift turns the Fill switch on until it's released.
    page.driver.browser.action.key_down(:shift).perform
    assert_selector "[role=switch][aria-checked=true]", text: "Fill"
    page.driver.browser.action.key_up(:shift).perform
    assert_selector "[role=switch][aria-checked=false]", text: "Fill"

    page.driver.browser.action.key_down(:shift).move_to(canvas.native, 0, 0).click.key_up(:shift).perform
    assert_announced(/\AFilled \d+ cells with Floor wood \(Shop\)\.\z/)
    filled = find("[data-testid=announcer]", visible: :all).text[/\d+/].to_i
    assert_operator filled, :>, 40, "the whole connected dungeon floor"
    click_on "Save"
    assert_selector "[data-editor-state]", text: "Saved"
    assert_equal filled, meeting_room.reload.map_data["ground"].count { it["model"] == "floor-wood" }

    height = -> { evaluate_script("document.getElementById('km-palette').getBoundingClientRect().height") }
    before = height.call
    toggle = find("[data-inspector-toggle]")
    assert_match(/\ACell \d+, \d+\z/, toggle.text)
    toggle.click
    assert_selector "[data-inspector-toggle][aria-expanded=false]"
    assert_no_text "Floor: Floor wood (Shop)"
    assert_operator height.call, :>, before + 150, "Models takes the room"

    refresh
    wait_for_editor
    assert_selector "[data-inspector-toggle][aria-expanded=false]" # remembered
    find("[data-inspector-toggle]").click
    assert_text "Floor: Floor wood (Shop)"
  end

  test "on a touch screen, the Fill switch makes a tap fill" do
    page.current_window.resize_to(*PHONE)
    log_in_moderator
    visit edit_kenneymini_space_editor_map_path(town, meeting_room)
    wait_for_editor
    click_on "Floor"
    click_on "Models"
    fill_in "Search models", with: "wood"
    find("[role=option][data-model='shop/floor-wood']").click
    find("[role=switch]", text: "Fill").click
    assert_selector "[role=switch][aria-checked=true]", text: "Fill"
    assert_announced "Fill on: tap or press Enter on a cell to fill its floor area."
    click_on "Models" # close the sheet
    touch_tap
    assert_announced(/\AFilled \d+ cells with Floor wood \(Shop\)\.\z/)
    click_on "Save"
    assert_selector "[data-editor-state]", text: "Saved"
    assert_operator meeting_room.reload.map_data["ground"].count { it["model"] == "floor-wood" }, :>, 40
  end

  test "people on a map see a moderator's saved changes without reloading" do
    using_session(:bob) { enter_world_as "Bob", character: "Knight" }
    using_session(:mod) do
      log_in_moderator
      visit edit_kenneymini_space_editor_map_path(town, plaza)
      wait_for_editor
      choose_model "Object", "barrel", "dungeon/barrel"
      click_canvas
      click_on "Save"
      assert_selector "[data-editor-state]", text: "Saved"
    end
    using_session(:bob) do
      assert_announced "Plaza was just changed by a moderator."
      assert_selector "#km-game[data-map-version='1']"
      assert_selector "#km-game[data-ready=true]"
    end
  end

  test "deleting a map sends its visitors to the default map; restoring brings it back" do
    using_session(:bob) do
      enter_world_as "Bob", character: "Knight"
      go_to "Meeting Room"
      assert_current_path %r{/kenneymini/spaces/town/maps/meeting-room}, wait: 30
      assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    end
    using_session(:mod) do
      log_in_moderator
      visit kenneymini_space_editor_root_path(town)
      click_on "Delete Meeting Room"
      assert_text "Meeting Room deleted."
      assert_selector "h2", text: "Deleted maps"
    end
    using_session(:bob) do
      assert_current_path %r{/kenneymini/spaces/town/maps/plaza}, wait: 30
      assert_text "Meeting Room has been closed." # the redirect's alert, when they arrive on the deleted map's address
    rescue Minitest::Assertion
      assert_current_path %r{/kenneymini/spaces/town/maps/plaza}
    end
    using_session(:mod) do
      click_on "Restore Meeting Room"
      assert_text "Meeting Room restored."
      assert_no_selector "h2", text: "Deleted maps"
    end
  end

  test "a stale save is refused, and the moderator can overwrite" do
    using_session(:first) do
      log_in_moderator
      visit edit_kenneymini_space_editor_map_path(town, meeting_room)
      wait_for_editor
    end
    using_session(:second) do
      log_in_moderator
      visit edit_kenneymini_space_editor_map_path(town, meeting_room)
      wait_for_editor
      choose_model "Object", "barrel", "dungeon/barrel"
      click_canvas
      click_on "Save"
      assert_selector "[data-editor-state]", text: "Saved"
    end
    using_session(:first) do
      choose_model "Object", "chest", "dungeon/chest"
      click_canvas
      click_on "Save"
      within("dialog[open]") do
        assert_text "Someone else saved this map since you opened it."
        click_on "Overwrite"
      end
      assert_selector "[data-editor-state]", text: "Saved"
    end
    seeded = Kenneymini::SeedMap.meeting_room["objects"].map { it["model"] }
    assert_equal((seeded + [ "chest" ]).tally, meeting_room.reload.map_data["objects"].map { it["model"] }.tally, "the second save's barrel was overwritten")
  end

  test "everything works from the keyboard, with announcements" do
    log_in_moderator
    visit edit_kenneymini_space_editor_map_path(town, meeting_room)
    wait_for_editor
    objects = meeting_room.map_data["objects"].size

    tab_to_canvas
    send_keys :arrow_up
    assert_announced(/\A5, 5: Floor \(Dungeon\)/)
    send_keys "]" # next object in the palette (and the Object tool)
    assert_selector "[data-tool=object][aria-pressed=true]"
    assert_announced(/selected\./)
    send_keys :enter
    assert_announced(/\APlaced .+ at 5, 5\.\z/)
    send_keys "r"
    assert_announced "Rotated the top object at 5, 5."
    chord :control, "z"
    assert_announced "Undone."
    chord :control, "s"
    assert_announced "Saved. Anyone on the map sees the changes now."
    placed = meeting_room.reload.map_data["objects"]
    assert_equal objects + 1, placed.size
    assert_equal [ [ 5, 5, 0 ] ], placed.select { it["x"] == 5 && it["z"] == 5 }.map { it.values_at("x", "z", "rot") }, "placed, and the rotation undone"

    send_keys :delete
    assert_announced "Erased at 5, 5."
    chord :control, "s"
    assert_announced "Saved. Anyone on the map sees the changes now."
    assert_equal objects, meeting_room.reload.map_data["objects"].size

    chord :shift, :enter
    assert_selector "[data-tool=floor][aria-pressed=true]"
    assert_announced(/\AFilled \d+ cells with .+\.\z/)
    chord :control, "z"
    assert_announced "Undone."
    assert_selector "[data-editor-state]", text: "Saved"
  end

  test "on a phone: bottom sheets, tap to place, drag to paint" do
    page.current_window.resize_to(*PHONE)
    log_in_moderator
    visit edit_kenneymini_space_editor_map_path(town, meeting_room)
    wait_for_editor

    click_on "Models"
    assert_selector "#km-palette[data-open]"
    fill_in "Search models", with: "barrel"
    find("[role=option][data-model='dungeon/barrel']").click
    click_on "Models" # close the sheet
    assert_selector "[data-tool=object][aria-pressed=true]"
    touch_tap
    assert_announced(/\APlaced Barrel \(Dungeon\) at \d+, \d+\.\z/)

    click_on "Floor"
    touch_drag(dx: -80)
    assert_announced(/Painted \d+ cells?\./)

    click_on "Cell"
    within("#km-inspector[data-open]") { assert_text "Floor: Floor concrete (Skate park)" }
    click_on "Save"
    assert_selector "[data-editor-state]", text: "Saved"
  end

  test "non-moderators can't see the editor" do
    log_in_as "Pat"
    assert_selector "h1", text: "Choose a world"
    visit kenneymini_space_editor_root_path(town)
    assert_no_selector "h1", text: "Map editor"
  end

  { "light, desktop" => [ "light", DESKTOP ], "dark, phone" => [ "dark", PHONE ] }.each do |label, (scheme, size)|
    test "axe finds no WCAG A/AA violations in the editor (#{label})" do
      page.current_window.resize_to(*size)
      emulate_media(scheme)
      log_in_moderator
      visit kenneymini_space_editor_root_path(town)
      assert_accessible
      click_on "New map"
      assert_accessible
      visit edit_kenneymini_space_editor_map_path(town, meeting_room)
      wait_for_editor
      assert_accessible
      click_on "Models" if size == PHONE
      assert_accessible
      click_on "Cell" if size == PHONE
      assert_accessible
      click_on "Settings"
      assert_accessible
      within("dialog[open]") { click_on "Cancel" }
      click_on "Save" # nothing to save: still a valid state
      meeting_room.update_columns(deleted_at: Time.current)
      visit kenneymini_space_editor_root_path(town)
      assert_accessible # with the deleted maps list
    end
  end

  private

  def log_in_moderator
    log_in_as "Mod", password: PASSWORD
    assert_selector "h1", text: "Choose a world"
  end

  def wait_for_editor = assert_selector "#km-editor[data-ready=true]", wait: WORLD_LOAD

  def canvas = find("#km-editor canvas.km-canvas")

  def choose_model(tool, search, key)
    click_on tool
    fill_in "Search models", with: search
    find("[role=option][data-model='#{key}']").click
    assert_selector "[role=option][data-model='#{key}'][aria-selected=true]"
  end

  # Offsets are from the canvas centre, which starts over the map's middle cell.
  def click_canvas(dx: 0, dy: 0)
    page.driver.browser.action.move_to(canvas.native, dx, dy).click.perform
  end

  def drag_canvas(dx: 0, dy: 0)
    page.driver.browser.action.move_to(canvas.native, 0, 0).click_and_hold
        .move_by(dx / 2, dy / 2).move_by(dx - (dx / 2), dy - (dy / 2)).release.perform
  end

  def touch_tap(dx: 0, dy: 0)
    action = page.driver.browser.action
    finger = action.add_pointer_input(:touch, "finger")
    action.move_to(canvas.native, dx, dy, device: finger.name).pointer_down(:left, device: finger.name)
          .pointer_up(:left, device: finger.name).perform
  end

  def touch_drag(dx: 0, dy: 0)
    action = page.driver.browser.action
    finger = action.add_pointer_input(:touch, "finger")
    action.move_to(canvas.native, 0, 0, device: finger.name).pointer_down(:left, device: finger.name)
          .move_by(dx / 2, dy / 2, device: finger.name).move_by(dx - (dx / 2), dy - (dy / 2), device: finger.name)
          .pointer_up(:left, device: finger.name).perform
  end

  def tab_to_canvas
    find("a", text: "Maps").send_keys(:tab)
    10.times do
      break if evaluate_script("document.activeElement.classList.contains('km-canvas')")

      send_keys :tab
    end
    assert evaluate_script("document.activeElement.classList.contains('km-canvas')"), "Tab reaches the map"
  end

  def send_keys(*keys) = page.driver.browser.action.send_keys(*keys).perform

  def chord(modifier, key) = page.driver.browser.action.key_down(modifier).send_keys(key).key_up(modifier).perform
end
