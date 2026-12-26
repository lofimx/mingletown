require "application_system_test_case"

# The underground rollercoaster (plans/2026-12-26-5-merveilles.md to
# -7-train-food.md) in a real browser: down a manhole, aboard, the remote,
# food, a merveille, and off at the other end.
class PaliUndergroundTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  NORTH = Math::PI

  setup { pali_space }

  # On the train from Lapin-Perdu to Chanterelle, so far along.
  def ride(progress: 0.1, **how)
    enter_pali_as "Alice"
    @alice = pali_player("Alice")
    station = pali_map("egouts-lapin-perdu")
    @alice.enter(station)
    Pali::Ride.board(@alice, station.coaster_at(12, 6)).update!(progress:, **how)
    visit pali_space_ride_path(pali_space)
    assert_aboard
  end

  def assert_aboard = assert_selector("#pl-ride[data-ready=true]", wait: PALI_LOAD)

  def lit?(name) = find_button(name)["aria-pressed"] == "true"

  # Presses a button as anyone would: with the mouse, or by keyboard.
  def key_press(name)
    find_button(name).send_keys(:enter)
  end

  test "down the manhole, aboard, and off at the other end" do
    enter_pali_as "Alice"
    stand("Alice", 6, 11, 0.0, map: "lapin-perdu")
    find("button[data-portal=egouts-lapin-perdu]").click
    assert_selector "[data-testid=place]", text: "Sous Lapin-Perdu", wait: PALI_LOAD
    assert_pali_ready
    stand("Alice", 12, 7, NORTH, map: "egouts-lapin-perdu")
    assert_selector "[data-testid=action-prompt]", text: /ride/i
    assert_accessible
    page.save_screenshot(Rails.root.join("tmp/station.png").to_s)
    press :space
    assert_aboard
    click_on "Exit: straight to Les égouts de Chanterelle"
    assert_selector "[data-testid=place]", text: "Sous Chanterelle-sous-Bois", wait: PALI_LOAD
    assert_pali_ready
    assert_equal "egouts-chanterelle", pali_player("Alice").map.slug
    assert_nil pali_player("Alice").ride
  end

  test "the remote: slow and fast turn each other off, by mouse and keyboard; asleep, only waking up is left" do
    ride
    assert_accessible
    click_on "Slow"
    assert_equal [ true, false ], [ lit?("Slow"), lit?("Fast") ]
    key_press "Fast"
    assert_equal [ false, true ], [ lit?("Slow"), lit?("Fast") ]
    key_press "Fast"
    assert_equal [ false, false ], [ lit?("Slow"), lit?("Fast") ]
    click_on "Lie back"
    assert lit?("Lie back")
    click_on "Sleep, with your bunny and blanket"
    assert_no_button "Slow"
    assert_equal "Wake up", evaluate_script("document.activeElement.innerText.trim()")
    assert_accessible
    visit pali_space_ride_path(pali_space) # closed and opened again, it goes on
    assert_aboard
    click_on "Wake up"
    assert lit?("Lie back")
    assert_equal "Sleep, with your bunny and blanket", evaluate_script("document.activeElement.getAttribute('aria-label')")
    assert_operator @alice.reload.ride.progress, :>, 0.1
  end

  test "a meal from its picture, a snack typed; and what you ate gives your hearts back" do
    ride
    click_on "A meal"
    within "dialog[data-testid=order][open]" do
      assert_selector "h2[lang=fr]", text: "Qu'est-ce que tu veux manger ?"
      assert_accessible within: "dialog[data-testid=order]"
      click_on "pizza"
      assert_text "Voilà une pizza ! Bon appétit !"
      assert_accessible within: "dialog[data-testid=order]"
      click_on "Merci !"
    end
    assert_equal "true", find_button("A meal (you've had this trip's)")["aria-disabled"]
    click_on "A snack"
    within "dialog[data-testid=order][open]" do
      fill_in "Or anything else, in French or English:", with: "a banana please"
      click_on "Order it"
      assert_text "Voilà une banane ! Bon appétit !"
      click_on "Merci !"
    end
    assert_equal %w[ pizza banane ], @alice.reload.bag

    @alice.enter(pali_map("lapin-perdu"))
    @alice.update_columns(hearts: 1, last_hit_at: Time.current)
    visit pali_space_map_path(pali_space, pali_map("lapin-perdu"))
    assert_pali_ready
    pali_character "Bag" do
      click_on "Eat the pizza"
      assert_no_button "Eat the pizza"
      assert_equal "Eat the banana", evaluate_script("document.activeElement.getAttribute('aria-label')")
      assert_accessible within: "dialog[data-testid=character]"
    end
    assert_equal Framework::Health::MAX, @alice.reload.hearts
  end

  test "a merveille from halfway: it's yours, follows you, and can be told not to" do
    ride progress: 0.44
    assert_equal "true", find_button("A merveille (from halfway)")["aria-disabled"]
    @alice.ride.update!(progress: 0.6)
    visit pali_space_ride_path(pali_space)
    assert_aboard
    click_on "A merveille"
    given = nil
    within "dialog[data-testid=merveille][open]" do
      given = Pali::Merveille.find(find(".pl-merveille")["data-merveille"])
      assert_text given.name
      assert_accessible within: "dialog[data-testid=merveille]"
      page.save_screenshot(Rails.root.join("tmp/merveille.png").to_s)
      click_on "Merci !"
    end
    assert_button "A merveille (you've had this trip's)"

    @alice.reload.enter(pali_map("lapin-perdu"))
    visit pali_space_map_path(pali_space, pali_map("lapin-perdu"))
    assert_selector "#pl-game[data-ready=true][data-companion=#{given.key}]", wait: PALI_LOAD
    pali_character "Merveilles" do
      assert_text "1 of 50"
      assert_selector ".pl-merveille", text: given.line
      assert_accessible within: "dialog[data-testid=character]"
      page.save_screenshot(Rails.root.join("tmp/merveilles-tab.png").to_s)
      assert lit?("Follow me")
      click_on "Follow me"
      assert_selector "button[aria-pressed=false]", text: "Follow me"
    end
    assert_nil @alice.reload.companion
  end

  test "on a phone, and at 320 pixels, everything fits" do
    ride progress: 0.3
    [ [ 390, 844 ], [ 320, 568 ], [ 844, 390 ] ].each do |width, height|
      page.current_window.resize_to(width, height)
      assert_operator evaluate_script("document.documentElement.scrollWidth"), :<=, width
      sizes = evaluate_script("[...document.querySelectorAll('[data-awake] button')].map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height, r.left, r.right]; })")
      sizes.each do |w, h, left, right|
        assert_operator [ w, h ].min, :>=, 44, "#{width} px"
        assert left >= 0 && right <= width, "#{width} px"
      end
      page.save_screenshot(Rails.root.join("tmp/ride-#{width}.png").to_s)
    end
  end
end
