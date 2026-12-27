require "application_system_test_case"

# The underground rollercoaster (plans/2026-12-26-5-merveilles.md to
# -7-train-food.md) in a real browser: down a manhole, aboard, the remote,
# food, a merveille, and off at the other end.
class PaliUndergroundTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers
  include ActiveJob::TestHelper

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
    click_on "Sortie : directement vers Les égouts de Chanterelle"
    assert_selector "[data-testid=place]", text: "Sous Chanterelle-sous-Bois", wait: PALI_LOAD
    assert_pali_ready
    assert_equal "egouts-chanterelle", pali_player("Alice").map.slug
    assert_nil pali_player("Alice").ride
  end

  test "the remote: slow and fast turn each other off, by mouse and keyboard; asleep, only waking up is left" do
    ride
    assert_accessible
    click_on "Mode tortue"
    assert_equal [ true, false ], [ lit?("Mode tortue"), lit?("Mode fusée") ]
    key_press "Mode fusée"
    assert_equal [ false, true ], [ lit?("Mode tortue"), lit?("Mode fusée") ]
    key_press "Mode fusée"
    assert_equal [ false, false ], [ lit?("Mode tortue"), lit?("Mode fusée") ]
    click_on "S'allonger"
    assert lit?("S'allonger")
    click_on "Dormir, avec doudou et couverture"
    assert_no_button "Mode tortue"
    assert_equal "Se réveiller", evaluate_script("document.activeElement.innerText.trim()")
    assert_accessible
    visit pali_space_ride_path(pali_space) # closed and opened again, it goes on
    assert_aboard
    click_on "Se réveiller"
    assert lit?("S'allonger")
    assert_equal "Dormir, avec doudou et couverture", evaluate_script("document.activeElement.getAttribute('aria-label')")
    assert_operator @alice.reload.ride.progress, :>, 0.1
  end

  test "a meal from its picture, a snack typed; and what you ate gives your hearts back" do
    ride
    click_on "Un repas"
    within "dialog[data-testid=order][open]" do
      assert_selector "h2[lang=fr]", text: "Qu'est-ce que tu veux manger ?"
      assert_accessible within: "dialog[data-testid=order]"
      click_on "pizza"
      assert_text "Voilà une pizza ! Bon appétit !"
      assert_accessible within: "dialog[data-testid=order]"
      click_on "Merci !"
    end
    assert_equal "true", find_button("Un repas (déjà reçu)")["aria-disabled"]
    click_on "Une collation"
    within "dialog[data-testid=order][open]" do
      fill_in "Ou autre chose, en français ou en anglais :", with: "a banana please"
      click_on "Commander"
      assert_text "Voilà une banane ! Bon appétit !"
      click_on "Merci !"
    end
    assert_equal %w[ pizza banane ], @alice.reload.bag

    @alice.enter(pali_map("lapin-perdu"))
    @alice.update_columns(hearts: 1, last_hit_at: Time.current)
    visit pali_space_map_path(pali_space, pali_map("lapin-perdu"))
    assert_pali_ready
    pali_character "Bag" do
      click_on "Manger : pizza"
      assert_no_button "Manger : pizza"
      assert_equal "Manger : banane", evaluate_script("document.activeElement.getAttribute('aria-label')")
      assert_accessible within: "dialog[data-testid=character]"
    end
    assert_equal Framework::Health::MAX, @alice.reload.hearts
  end

  test "a merveille from halfway: it's yours, follows you, and can be told not to" do
    ride progress: 0.44
    assert_equal "true", find_button("Une merveille (à mi-chemin)")["aria-disabled"]
    @alice.ride.update!(progress: 0.6)
    visit pali_space_ride_path(pali_space)
    assert_aboard
    click_on "Une merveille"
    given = nil
    within "dialog[data-testid=merveille][open]" do
      given = Pali::Merveille.find(find(".pl-merveille")["data-merveille"])
      assert_text given.name
      assert_accessible within: "dialog[data-testid=merveille]"
      page.save_screenshot(Rails.root.join("tmp/merveille.png").to_s)
      click_on "Merci !"
    end
    assert_button "Une merveille (déjà reçu)"

    @alice.reload.enter(pali_map("lapin-perdu"))
    visit pali_space_map_path(pali_space, pali_map("lapin-perdu"))
    assert_selector "#pl-game[data-ready=true][data-companion=#{given.key}]", wait: PALI_LOAD
    pali_character "Merveilles" do
      assert_text "1 sur 50"
      assert_selector ".pl-merveille", text: given.line
      assert_accessible within: "dialog[data-testid=character]"
      page.save_screenshot(Rails.root.join("tmp/merveilles-tab.png").to_s)
      assert lit?("Suis-moi")
      click_on "Suis-moi"
      assert_selector "button[aria-pressed=false]", text: "Suis-moi"
    end
    assert_nil @alice.reload.companion
  end

  test "handing over: Églantine takes the mint, and an apple as a present, without a word being said" do
    fake = scripted("Églantine" => [ npc_reply([ [ "Merci", "thank you" ], [ "!", nil ] ]) ]) # she never proposes anything
    with_chatty_open_router(fake) { perform_enqueued_jobs { hand_over_to_eglantine } }
  end

  def hand_over_to_eglantine
    enter_pali_as "Alice"
    alice = pali_player("Alice")
    %w[ menthe pomme ].each { alice.keep(it) }
    home = pali_map("lapin-perdu-place").map_data["objects"].find { it["npc"] == "ga_eglantine" }
    page.current_window.resize_to(390, 844)
    stand("Alice", home["x"], home["z"] + 1, NORTH, map: "lapin-perdu-place")
    press :space
    within "dialog[data-testid=conversation][open]" do
      click_on "Donner"
      assert_accessible within: "dialog[data-testid=conversation]"
      page.save_screenshot(Rails.root.join("tmp/donner.png").to_s)
      click_on "menthe", exact: true
      assert_text "Voici de la menthe !"
      assert_selector ".pl-talk__line--note", text: /takes the mint.*gives you a pot of mint tea/
      click_on "Donner"
      assert_no_button "menthe", exact: true
      click_on "pomme"
      assert_selector ".pl-talk__line--note", text: "You give Églantine an apple."
    end
    assert_equal %w[ the ], alice.reload.bag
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
