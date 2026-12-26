require "application_system_test_case"

# Reading quests (plans/2026-12-26-4-reading-quests.md), in a real browser:
# a card held up, read (typed here), and its picture chosen.
class PaliReadingTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  setup { pali_space.then { enter_pali_as "Alice" } }

  def facing(npc, map)
    pali_map(map).map_data["objects"].find { it["npc"] == npc }.then { stand "Alice", it["x"], it["z"] + 1, Math::PI, map: }
  end

  def read(text)
    fill_in "Type the card, in French", with: text
    click_on "Say"
  end

  test "Biscotte's cards: read each, choose its picture, and earn coins; three tries are enough" do
    facing "ga_biscotte", "lapin-perdu"
    press :space
    within "dialog[data-testid=conversation][open]" do
      click_on "Read a card"
      assert_selector ".pl-card__text[lang=fr-FR]", text: "le chat"
      assert_button "Hear the card"
      click_on "Type instead" if has_button?("Type instead", wait: 0)
      assert_no_button "a cat"
      read "Le chat"
      assert_selector "[role=status]", text: "Well read! Now choose its picture."
      assert_selector "button[aria-label]:focus", count: 1
      click_on "a mouse"
      assert_selector "[role=status]", text: "Not that one. Try another!"
      assert_button "a mouse", disabled: true
      page.save_screenshot(Rails.root.join("tmp/card.png").to_s)
    end
    assert_accessible within: "dialog[data-testid=conversation]"
    within "dialog[data-testid=conversation][open]" do
      click_on "a cat"
      assert_selector ".pl-card__text", text: "un canard"
      assert_selector ".pl-talk__line--note", text: "Step 1 of 4 done! Next: Read Biscotte's card."
      2.times do
        read "euh"
        assert_selector "[role=status]", text: "Nearly! Listen, then read it again."
        assert_field "Type the card, in French", with: ""
        assert_no_button "a duck"
        sleep 0.3
      end
      read "euh"
      assert_selector "[role=status]", text: "Good try! Now choose its picture."
      click_on "a duck"
      assert_selector ".pl-card__text", text: "la souris"

      click_on "Read a card" # put away: talking again
      assert_no_selector "[data-testid=card]"
      assert_field "Your reply, in French"
      click_on "Read a card"
      read "la souris"
      click_on "a mouse"
      assert_selector ".pl-card__text", text: "le cochon"
      read "le cochon"
      click_on "a pig"
      assert_no_selector "[data-testid=card]"
      assert_no_button "Read a card"
      assert_selector ".pl-talk__line--note", text: /Quest finished: Reading: the animals/
    end
    assert_equal 4, pali_player("Alice").reload.coins
  end

  test "a long card fits on a phone, and at 200%" do
    quest = "ga_lire_histoires"
    Pali::QuestState.create!(player: pali_player("Alice"), quest:, step: 2)
    facing "ga_aubergine", "bazar"
    press :space
    [ [ 390, 844 ], [ 320, 640 ], [ 640, 400 ] ].each do |width, height|
      page.current_window.resize_to(1280, 800)
      page.current_window.resize_to(width, height)
      within "dialog[data-testid=conversation][open]" do
        click_on "Read a card" if has_no_selector?("[data-testid=card]", wait: 0.3)
        assert_selector ".pl-card__text", text: "La grenouille mange une glace dans l'avion."
        click_on "Type instead" if has_button?("Type instead", wait: 0)
        read "La grenouille mange une glace dans l'avion" if has_field?("Type the card, in French", wait: 0)
        assert_button "a frog"
      end
      assert_equal 0, evaluate_script("document.querySelector('dialog[open]').scrollWidth - document.querySelector('dialog[open]').clientWidth")
      assert_equal 0, evaluate_script("document.querySelector('.pl-card').scrollWidth - document.querySelector('.pl-card').clientWidth")
      assert_accessible within: "dialog[data-testid=conversation]"
      page.save_screenshot(Rails.root.join("tmp/card-#{width}.png").to_s)
    end
  ensure
    page.current_window.resize_to(1280, 800)
  end
end
