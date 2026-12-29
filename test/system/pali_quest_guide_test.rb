require "application_system_test_case"

# Finding your way through quests (plans/2026-12-26-1-clearer-quests-and-character-screen.md),
# in a real browser with OpenRouter faked: what's next, every step said, who
# follows you home, people easy to press, and the Character Screen.
class PaliQuestGuideTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  SOUTH, NORTH = 0.0, Math::PI

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
    enter_pali_as "Alice"
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  # A person's label, as the world draws it.
  def label(name) = find(".pl-label", text: name)

  test "Noisette: a hint with her picture, any French will do, each step is said, and she follows you to Pompon" do
    fake = scripted("Pompon" => [ npc_reply([ [ "Oh", "oh" ] ]) ], "Noisette" => [ npc_reply([ [ "Bravo", "well done" ] ]) ])
    with_chatty_open_router(fake) do
      stand "Alice", 8, 8, NORTH, map: "lapin-perdu"
      assert_selector "[data-testid=next-hint]", text: "Parle à Pompon ou Biscotte."
      assert_equal "next", label("Pompon")["data-mark"]
      talk("Bonjour", language: "French") do
        assert_selector ".pl-talk__line--note", text: "Step 1 of 3 done! Next: Look for Noisette behind the giant flowers."
      end
      assert_selector "[data-testid=quest-card].pl-quest--step", text: "Cherche Noisette derrière les fleurs.", visible: :all
      assert_selector "[data-testid=next-hint] img[src*='ga_noisette']"
      assert_nil label("Noisette")["data-mark"], "she's hiding"
      assert_equal "wait", label("Pompon")["data-mark"]

      stand "Alice", 18, 3, NORTH, map: "lapin-perdu"
      talk("Coucou", language: "French") { assert_selector ".pl-talk__line--note", text: "Step 2 of 3 done!" }
      assert_no_selector ".pl-label", text: "Noisette"
      stand "Alice", 8, 8, NORTH, map: "lapin-perdu"
      assert_no_selector ".pl-label", text: "Noisette"
      talk("Voilà", language: "French") { assert_selector ".pl-talk__line--note", text: /Quest finished: The lost bunny/ }
      assert_selector ".pl-label", text: "Noisette" # beside Pompon now, without reloading
      stand "Alice", 9, 8, NORTH, map: "lapin-perdu"
      assert_selector "[data-testid=action-prompt]", text: /Noisette/
      talk("Salut", language: "French") { assert_selector ".pl-talk__line--npc", text: "Bravo" }
    end
  end

  test "the troll: a mark, and once he's asked for his ruby, a quest to find it" do
    with_chatty_open_router(scripted("Péage" => [ npc_reply([ [ "HALTE", "stop" ], [ "rubis", "ruby" ] ]) ])) do
      stand "Alice", 10, 8, NORTH / 2, map: "pont"
      assert_equal "next", label("Péage")["data-mark"]
      page.save_screenshot(Rails.root.join("tmp/troll.png").to_s)
      talk("Bonjour", language: "French") { assert_selector ".pl-talk__line--npc", text: "HALTE" }
      assert_selector ".pl-label[data-mark=wait]", text: "Péage"
      assert_selector "[data-testid=next-hint]", text: "Trouve : rubis."
    end
  end

  test "someone is pressed anywhere on their body, and shows it when pointed at" do
    stand "Alice", 8, 12, NORTH, map: "lapin-perdu"
    at = label("Pompon").evaluate_script("(() => { const r = this.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom + 14]; })()")
    playwright { it.mouse.move(*at) }
    assert_selector ".pl-label--pointed", text: "Pompon"
    assert_equal "pointer", pali_canvas.evaluate_script("this.style.cursor")
    playwright { it.mouse.click(*at) }
    assert_selector "dialog[data-testid=conversation][open] h2", text: "Pompon", wait: 15
  end

  test "the Character Screen: you, your bag and your quests, by mouse, keyboard and menu, on a phone too" do
    player = pali_player("Alice")
    Pali::QuestState.create!(player:, quest: "ga_lapin", step: 3, done_at: Time.current)
    Pali::QuestState.create!(player:, quest: "ga_the", step: 1)
    player.keep("cle-barriere")
    stand "Alice", 9, 12, SOUTH, map: "lapin-perdu-place"

    find("[data-testid=character-button]").click
    screen = "dialog[data-testid=character]"
    assert_selector "#{screen}[open][data-live=true] canvas[data-drawn=true]", visible: :all, wait: 20
    assert_accessible within: screen
    page.save_screenshot(Rails.root.join("tmp/character.png").to_s)
    press :arrow_right
    assert_selector "[role=tab][aria-selected=true]:focus", text: "Bag"
    assert_selector "[data-bag] li[data-item=cle-barriere]", text: "clé"
    assert_accessible within: screen
    press :end
    assert_selector "[role=tab][aria-selected=true]:focus", text: "Merveilles"
    press :arrow_left
    assert_selector "li[data-quest=ga_lapin].pl-quests__quest--done [lang=fr-FR]", text: "Le lapin perdu"
    assert_selector "li[data-quest=ga_the]", text: /Le thé à la menthe.*Trouve : menthe/m
    assert_no_selector "#pl-character-character"
    assert_selector ".pl-quests__secret", minimum: 5
    assert_accessible within: screen
    within("li[data-quest=ga_the]") { click_on "menthe", match: :first }
    within("[data-testid=gloss]") { assert_selector "dd", text: "mint" }
    press :escape
    assert_selector ".pl-quests__key li", count: 5
    assert_selector ".pl-quests__key li", text: "Is waiting for something from you."
    find(".pl-quests__key").execute_script("this.scrollIntoView({ block: 'end' })")
    page.save_screenshot(Rails.root.join("tmp/quests.png").to_s)
    press :escape
    assert_no_selector "#{screen}[open]"

    page.current_window.resize_to(320, 640)
    find("[data-testid=next-hint]").click
    assert_selector "#{screen} [role=tab][aria-selected=true]", text: "Quests"
    assert page.evaluate_script("document.documentElement.scrollWidth <= innerWidth && (e => e.scrollWidth <= e.clientWidth)(document.querySelector('#{screen}'))"), "sideways scrolling"
    page.save_screenshot(Rails.root.join("tmp/quests-320.png").to_s)
    find("#{screen} [role=tab]", text: "Merveilles").click
    assert page.evaluate_script("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('#{screen}'))"), "sideways scrolling"
    press :escape
    pali_menu { click_on "Character" }
    assert_selector "#{screen} [role=tab][aria-selected=true]", text: "Character"
    assert_accessible within: screen
    press :escape
    assert_accessible
    page.save_screenshot(Rails.root.join("tmp/hud-320.png").to_s)
  end
end
