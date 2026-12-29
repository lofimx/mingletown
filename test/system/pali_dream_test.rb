require "application_system_test_case"

# The dream realm (plans/2026-12-25-insomnia-gallia.md) in a real browser,
# with OpenRouter faked: falling asleep and waking up, a gate and its key,
# magic words, a fight, and the card for a finished quest.
class PaliDreamTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  SOUTH, NORTH, WEST, EAST = 0.0, Math::PI, -Math::PI / 2, Math::PI / 2

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def dream(*items)
    enter_pali_as "Alice"
    items.each { pali_player("Alice").keep(it) }
  end

  test "falling asleep by the old woman's house, and waking up there again" do
    dream
    stand("Alice", 4, 7, NORTH, map: "village")
    assert_selector "[data-testid=action-prompt]", text: /sleep|lie down/i
    press :space
    within("dialog[data-testid=sleep][open]") { click_on "Get up" }
    assert_no_selector "dialog[data-testid=sleep][open]"
    pali_menu { click_on "Fall asleep" }
    within "dialog[data-testid=sleep][open]" do
      assert_accessible within: "dialog[data-testid=sleep]"
      click_on "Fall asleep"
    end
    assert_selector "[data-testid=place]", text: "Lapin-Perdu", wait: PALI_LOAD
    assert_pali_ready
    assert_announced "You're dreaming."
    assert_equal "lapin-perdu", pali_player("Alice").map.slug
    stand("Alice", 3, 9, NORTH, map: "lapin-perdu")
    press :space
    within("dialog[data-testid=sleep][open]") { click_on "Fermer les yeux, et se réveiller" }
    assert_selector "[data-testid=place]", text: "Gāma", wait: PALI_LOAD
    assert_equal "village", pali_player("Alice").reload.map.slug
  end

  test "a sign reads in French, and its words can be looked up, by keyboard or on a phone" do
    dream
    stand("Alice", 13, 9, NORTH, map: "route")
    assert_selector "[data-testid=action-prompt]", text: "Read the sign"
    press :space
    assert_selector "dialog[data-testid=sign][open] .mt-sign__text[lang=fr-FR]", text: "Nord"
    assert_equal "Close", evaluate_script("document.activeElement.textContent")
    assert_accessible within: "dialog[data-testid=sign]"
    press "Shift+Tab" # back from Close to the last word
    press :enter
    within("[data-testid=gloss]") { assert_selector "dd", text: "a village (lapin perdu: lost rabbit)" }
    assert_accessible within: "[data-testid=gloss]"
    press :escape
    assert_no_selector "[data-testid=gloss]"
    assert_equal "Lapin-Perdu", evaluate_script("document.activeElement.textContent")
    page.current_window.resize_to(320, 640)
    find("dialog[data-testid=sign] button.pl-word", text: "forêt").click
    within("[data-testid=gloss]") { assert_selector "dd", text: "forest" }
    assert_operator evaluate_script("document.querySelector('[data-testid=gloss]').getBoundingClientRect().right"), :<=, 320
    press :escape
    press :escape
    assert_no_selector "dialog[data-testid=sign][open]"
  end

  test "Noisette is found: the card and the key, and the gate opens" do
    pompon = npc_reply([ [ "Merci", "thank you" ] ], [ { type: "give_item", item: "cle-barriere" } ])
    with_chatty_open_router(scripted("Pompon" => [ pompon ])) do
      dream
      Pali::QuestState.create!(player: pali_player("Alice"), quest: "ga_lapin", step: 2)
      stand("Alice", 20, 9, EAST, map: "lapin-perdu")
      assert_selector "button[data-portal=lapin-perdu-place]", text: "🔒"
      press :arrow_right
      assert_equal "lapin-perdu", pali_player("Alice").map.slug
      stand("Alice", 8, 8, NORTH, map: "lapin-perdu")
      press :space
      within("dialog[data-testid=conversation][open]") { pali_reply "Noisette est là !", language: "French" }
      assert_selector "[data-testid=quest-card]", text: "The lost bunny"
      assert_selector "dialog[data-testid=conversation] [role=log]", text: /Quest finished: The lost bunny/
      page.save_screenshot(Rails.root.join("tmp/quest-card.png").to_s)
      press :escape
      assert_no_selector "[data-testid=quest-card]"
      stand("Alice", 20, 9, EAST, map: "lapin-perdu")
      assert_selector "button[data-portal=lapin-perdu-place]", text: "→"
      find("button[data-portal=lapin-perdu-place]").click
      assert_selector ".pl-hud__map", text: "Lapin-Perdu, la place", wait: PALI_LOAD
      assert_accessible
    end
  end

  test "magic: a word typed, whatever its accents, sends the shadows away for good; on a phone too" do
    dream "lumiere", "feu"
    [ [ 390, 844 ], [ 320, 640 ] ].each do |width, height|
      page.current_window.resize_to(width, height)
      stand("Alice", 18, 6, NORTH, map: "foret")
      assert page.evaluate_script("document.documentElement.scrollWidth <= innerWidth"), "sideways scrolling at #{width}"
      find("[data-testid=magic]").click
      assert_selector "dialog[data-testid=spells][open] [data-spell]", count: 2
      assert_accessible within: "dialog[data-testid=spells]"
      page.save_screenshot(Rails.root.join("tmp/spells-#{width}.png").to_s)
      press :escape
    end
    find("[data-testid=magic]").click
    fill_in "Ou dis-en un", with: "lumiere"
    within("dialog[data-testid=spells]") { click_on "Dire" }
    assert_announced "It works! The way is open."
    assert_equal [ [ 18, 5, "cleared" ] ], Pali::Deed.where(player: pali_player("Alice")).pluck(:x, :z, :kind)
    stand("Alice", 18, 6, NORTH, map: "foret")
    pali_walk(:arrow_up)
  end

  test "a will-o'-the-wisp goes out at the word for ice, and drops its coins" do
    dream "glace"
    Pali::Deed.create!(player: pali_player("Alice"), map_slug: "foret", x: 4, z: 5, kind: "cleared") # over the frozen ford
    stand("Alice", 7, 4, NORTH, map: "foret")
    assert_selector "[data-testid=attack]"
    find("[data-testid=magic]").click
    find("[data-spell=glace]").click
    assert_announced(/It goes out with a tiny puff\. You find 3 gold coins/)
    assert_equal 3, pali_player("Alice").coins
    assert_accessible
  end
end
