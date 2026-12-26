require "application_system_test_case"

# Acceptance tests for the Pali world (phase 3: the skeleton), through a real browser.
class PaliWorldTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include AxeHelpers

  setup { pali_space }

  test "a visitor enters the Village in the time of the Buddha, reads the sign and walks" do
    enter_pali_as "Alice", character: "Ochre"
    assert_selector "[data-testid=place]", text: "Gāma · the time of the Buddha"
    assert_selector ".pl-hud__map", text: "Village"
    assert_announced "You're in Gāma, in the time of the Buddha. Nobody else is here yet."
    assert_equal "Village. Use the arrow keys to walk, and Space to read signs, talk and meditate. The menu lists places to go and the words you know; Character shows what you carry and your quests.", pali_canvas["aria-label"]
    assert evaluate_script("document.activeElement === document.querySelector('#pl-game canvas')"), "the world should have focus on arrival"
    assert_equal "12,8", pali_cell
    assert_equal "ochre", pali_player("Alice").character

    assert_selector "[data-testid=action-prompt]", text: /Space\s+Read the sign/
    press :space
    assert_selector "dialog[data-testid=sign][open]", text: "Speak Pali!"
    assert_accessible within: "dialog[data-testid=sign]"
    press :escape
    assert_no_selector "dialog[data-testid=sign][open]"

    pali_walk :arrow_down
    wait_until { pali_player("Alice").reload.then { [ it.x.round, it.z.round ] } != [ 12, 8 ] }

    assert_accessible
    emulate_media "dark"
    assert_accessible
  end

  test "the script switch writes places in Devanagari, for this browser, and Settings shows the same switch" do
    enter_pali_as "Alice"
    pali_menu do
      choose "Devanagari: पालि", allow_label_click: true
      assert_accessible within: "#pl-menu"
    end
    assert_selector "[data-testid=place] [lang=pi-Deva]", text: "गाम"

    visit current_path
    assert_pali_ready
    assert_selector "[data-testid=place] [lang=pi-Deva]", text: "गाम"
    assert_announced "You're in Gāma, in the time of the Buddha." # in Latin: the live region is English

    visit settings_path
    within "[data-world-settings=pali]" do
      assert_selector "input[type=radio][value=deva]:checked", visible: :all
      choose "Latin (IAST): Pāli", allow_label_click: true
    end
    assert_accessible within: "[data-world-settings=pali]"
    assert_equal "latn", evaluate_script("localStorage.getItem('pali.script')")
  end

  test "the road to Jetavana; there, meditating in a cell opens your eyes in the same cell at Dhamma Sineru, today" do
    enter_pali_as "Alice"
    pali_menu do
      click_on "Go to"
      click_on "Go to Jetavana"
    end
    assert_pali_ready
    assert_selector "[data-testid=place]", text: "Jetavana · the time of the Buddha"
    assert_selector "#pl-game.pl-game--ancient"

    pali_menu do
      click_on "Go to"
      click_on "Go to Dhamma Sineru, today (meditate in a cell)"
    end
    within "dialog[data-testid=meditate][open]", wait: 20 do # walked to the nearest cell, and sat
      assert_selector "h2", text: "Meditating at the meditation cell"
      assert_equal "Keep sitting", page.evaluate_script("document.activeElement.textContent")
    end
    cell = pali_cell
    assert_accessible
    click_on "Open your eyes at Dhamma Sineru, today"

    assert_pali_ready
    assert_selector "[data-testid=place]", text: "Dhamma Sineru · today"
    assert_announced "You open your eyes. You're in Dhamma Sineru, today. Nobody else is here yet."
    assert_equal cell, pali_cell
  end

  test "sitting on a mat in the meditation hall: keep sitting, or get up" do
    enter_pali_as "Alice"
    pali_player("Alice").update!(map: pali_map("jetavana"), x: 16.0, z: 13.0, facing: -Math::PI / 2) # in the hall's aisle, facing a mat
    visit pali_space_map_path(pali_space, pali_map("jetavana"))
    assert_pali_ready
    assert_selector "[data-testid=action-prompt]", text: "Meditate on the mat"
    press :space
    within("dialog[data-testid=meditate][open]") { assert_no_button "Open your eyes", exact: false }
    press :escape # keeps sitting
    assert_no_selector "dialog[data-testid=meditate][open]"
    assert_selector "#pl-game[data-self-cell='15,13']" # seated on the mat (reported a moment after)
    press :space
    click_on "Get up"
    assert_announced "You get up."
  end

  test "learners see each other and can chat" do
    enter_pali_as "Alice"
    using_session(:bob) do
      enter_pali_as "Bob", character: "Sky"
      assert_selector "#pl-roster li[data-username=Alice]", visible: :all
    end
    assert_selector "#pl-roster li[data-username=Bob]", visible: :all
    assert_announced "Bob joined Village."

    open_chat
    open_room "Village"
    say "namo, Bob!"
    using_session(:bob) do
      open_chat
      open_room "Village"
      assert_selector ".mt-chat__message", text: "namo, Bob!", wait: 10
    end
  end
end
