require "application_system_test_case"

# Québec, France and Japan (plans/2026-12-25-pali-french-japanese.md), in a
# real browser with OpenRouter faked: journeys by flags from a meditation
# hall, conversations and quests in French and Japanese.
class PaliCountriesTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def journey(flag) = find("dialog[data-testid=meditate][open] [data-journey=#{flag}]")

  test "from a cushion at Dhamma Sineru to Québec by its flag, with the keyboard alone, and back again" do
    enter_pali_as "Alice"
    stand "Alice", 4, 7, -Math::PI / 2, map: "sineru" # in the hall's aisle, facing the cushion by the door
    assert_selector "[data-testid=action-prompt]", text: "Meditate on the cushion"
    press :space
    within "dialog[data-testid=meditate][open]" do
      assert_selector "[role=group][aria-labelledby=pl-journeys-title]"
      assert_equal [ "Québec: Dhamma Suttama", "France: Dhamma Mahi", "Japan: Dhamma Adicca" ], all(".pl-journey").map { it["aria-label"] }
      assert_equal "Keep sitting", evaluate_script("document.activeElement.textContent")
    end
    assert_accessible
    press :tab, :tab # past Get up
    assert_equal "quebec", evaluate_script("document.activeElement.dataset.journey")
    press :enter

    assert_selector "[data-testid=place]", text: "Dhamma Suttama · Québec, today", wait: 30
    assert_pali_ready
    assert_announced "You open your eyes. You're in Dhamma Suttama, Québec, today. Nobody else is here yet."
    assert_equal Pali::SeedMap.arrival("suttama").join(","), pali_cell

    press :space # still on a cushion
    assert_no_selector "[data-journey=quebec]"
    journey("india").click
    assert_selector "[data-testid=place]", text: "Dhamma Sineru · today", wait: 30
    assert_pali_ready
    assert_equal Pali::SeedMap.arrival("sineru").join(","), pali_cell
  end

  test "beginning in Québec: by its flag, at Suttama's gate; and somewhere else from the menu" do
    log_in_as "Alice"
    click_on "Enter Pali"
    choose "Indigo", allow_label_click: true
    click_on "Enter Pali"
    assert_selector "h1", text: "Where would you like to begin?"
    assert_accessible
    find("button[value=quebec]").click
    assert_pali_ready
    assert_selector "[data-testid=place]", text: "Dhamma Suttama · Québec, today"
    pali_menu { click_on "Begin somewhere else" }
    assert_selector "h1", text: "Where would you like to begin?"
    find("button[value=japan]").click
    assert_pali_ready
    assert_selector "[data-testid=place]", text: "Japan, today"
  end

  test "the countries to begin in, and the flags to travel by, at phone width in the dark scheme" do
    page.current_window.resize_to(390, 844)
    emulate_media("dark")
    enter_pali_as "Alice"
    visit pali_space_beginning_path(pali_space)
    assert_selector "h1", text: "Where would you like to begin?"
    assert_accessible
    page.save_screenshot(ENV["SHOTS"] + "/begin.png") if ENV["SHOTS"]
    stand "Alice", 4, 7, -Math::PI / 2, map: "sineru"
    press :space
    assert_selector "dialog[data-testid=meditate][open] .pl-journey", count: 3
    assert_accessible within: "dialog[data-testid=meditate]"
    page.save_screenshot(ENV["SHOTS"] + "/flags.png") if ENV["SHOTS"]
    all("dialog[data-testid=meditate] .pl-journey").each do |flag|
      size = flag.evaluate_script("[this.offsetWidth, this.offsetHeight]")
      assert size.min >= 44, "#{flag["aria-label"]}: #{size}"
    end
  ensure
    page.current_window.resize_to(1280, 800)
  end

  test "Mathieu's tuque: asked about in French, found on a garden chair, brought back, and a candy for thanks" do
    fake = scripted(
      "Jean-Robert Pierre" => [ npc_reply([ [ "Au", "in the" ], [ "jardin", "garden" ], [ "!", nil ] ], [ { type: "step_done", quest: "qc_tuque", step: "ask" } ]) ],
      "Mathieu Gagnon" => [ npc_reply([ [ "Ma", "my" ], [ "tuque", "woollen hat" ], [ "!", nil ] ],
                                      [ { type: "step_done", quest: "qc_tuque", step: "bring" }, { type: "give_item", item: "maple-candy" } ]) ]
    )
    with_chatty_open_router(fake) do
      enter_pali_as "Alice"
      stand "Alice", 5, 7, Math::PI, map: "suttama" # in the dining hall, before Jean-Robert
      assert_selector "[data-testid=action-prompt]", text: "Talk to Jean-Robert Pierre"
      talk("Où est la tuque?", language: "French") do
        assert_selector "h2[lang=fr-CA]", text: "Jean-Robert Pierre"
        assert_selector ".pl-talk__line--learner [lang=fr-CA]", text: "Où est la tuque?"
        assert_selector ".pl-talk__line--npc [lang=fr-CA]", text: "Au jardin!"
        assert_accessible within: "dialog[data-testid=conversation]"
        find("button.pl-word", text: "jardin").click
        assert_selector "[data-testid=gloss] dd", text: "garden"
        press :escape
      end

      stand "Alice", 17, 13, 0.0, map: "suttama" # in the garden, before the chair
      assert_selector "[data-testid=action-prompt]", text: "Take the tuque"
      press :space
      assert_selector ".pl-note, [data-testid=note]", text: "tuque"
      assert_equal %w[ tuque ], pali_player("Alice").bag

      stand "Alice", 10, 5, Math::PI, map: "suttama" # before Mathieu, by the woodpile
      talk("Voici ta tuque.", language: "French") do
        assert_selector ".pl-talk__line--note", text: "Mathieu Gagnon takes the tuque."
        assert_selector ".pl-talk__line--note", text: "Mathieu Gagnon gives you a maple candy."
      end
      assert_equal %w[ maple-candy ], pali_player("Alice").bag
      assert pali_player("Alice").quest_states.find_by!(quest: "qc_tuque").done?
      pali_menu do
        click_on "Bag"
        assert_selector "li[data-item=maple-candy] [lang=fr-CA]", text: "sucre d'érable"
      end
    end
  end

  test "milk for the souper: down to the dépanneur in Montebello and back up" do
    fake = scripted(
      "Jean-Robert Pierre" => [ npc_reply([ [ "lait", "milk" ] ], [ { type: "step_done", quest: "qc_depanneur", step: "errand" } ]),
                                npc_reply([ [ "Merci", "thank you" ] ], [ { type: "step_done", quest: "qc_depanneur", step: "bring" } ]) ],
      "Linh Tremblay" => [ npc_reply([ [ "Deux", "two" ], [ "piasses", "dollars" ] ], [ { type: "give_item", item: "milk" } ]) ]
    )
    with_chatty_open_router(fake) do
      enter_pali_as "Alice"
      stand "Alice", 5, 7, Math::PI, map: "suttama"
      talk("Oui, je vais au dépanneur.", language: "French") { assert_selector ".pl-talk__line--npc", text: "lait" }
      pali_menu do
        click_on "Go to"
        click_on "Go to Montebello"
      end
      assert_selector "[data-testid=place] [lang=fr-CA]", text: "Montebello", wait: 30
      stand "Alice", 15, 9, Math::PI, map: "montebello"
      talk("Du lait, s'il te plaît.", language: "French") { assert_selector ".pl-talk__line--note", text: "Linh Tremblay gives you a carton of milk." }
      stand "Alice", 5, 7, Math::PI, map: "suttama"
      talk("Voilà!", language: "French") { assert_selector ".pl-talk__line--note", text: "Jean-Robert Pierre takes the milk." }
      assert pali_player("Alice").quest_states.find_by!(quest: "qc_depanneur").done?
    end
  end

  test "bread for lunch in France: Madame Roussel waits for a bonjour" do
    fake = scripted(
      "Karim Benali" => [ npc_reply([ [ "pain", "bread" ] ], [ { type: "step_done", quest: "fr_pain", step: "errand" } ]),
                          npc_reply([ [ "Merci", "thank you" ] ], [ { type: "step_done", quest: "fr_pain", step: "bring" } ]) ],
      "Madame Roussel" => [ npc_reply([ [ "Bonjour", "hello" ], [ "…", nil ], [ "?", nil ] ]), npc_reply([ [ "Voilà", "here you are" ] ], [ { type: "give_item", item: "baguettes" } ]) ]
    )
    with_chatty_open_router(fake) do
      enter_pali_as "Alice"
      stand "Alice", 19, 5, Math::PI, map: "mahi"
      talk("Oui, à la boulangerie.", language: "French") { assert_selector ".pl-talk__line--npc [lang=fr-FR]", text: "pain" }
      stand "Alice", 16, 8, Math::PI, map: "champignelles"
      talk("Deux baguettes.", language: "French") { assert_selector ".pl-talk__line--npc", text: "Bonjour…?" }
      assert_empty pali_player("Alice").bag
      talk("Bonjour madame! Deux baguettes, s'il vous plaît.", language: "French") { assert_selector ".pl-talk__line--note", text: "Madame Roussel gives you two baguettes." }
      stand "Alice", 19, 5, Math::PI, map: "mahi"
      talk("Voilà le pain.", language: "French") { assert_selector ".pl-talk__line--note", text: "Karim Benali takes the baguettes." }
    end
  end

  HAJIMEMASHITE = [ [ "はじめまして", "nice to meet you", "はじめまして" ], [ "。", nil ], [ "私", "I", "わたし" ], [ "は", "topic marker", "は", "particle" ], [ "佐藤", "Satō", "さとう" ], [ "です", "am", "です" ], [ "。", nil ] ].freeze

  test "meeting Satō in Japanese: kana for a beginner, rōmaji by the switch, furigana as you learn; and slippers" do
    fake = scripted("佐藤 由美子" => [ npc_reply(HAJIMEMASHITE, [ { type: "step_done", quest: "jp_hajimemashite", step: "introduce" }, { type: "give_item", item: "slippers" } ]) ])
    with_chatty_open_router(fake) do
      enter_pali_as "Alice"
      stand "Alice", 17, 15, Math::PI / 2, map: "adicca"
      assert_selector "[data-testid=action-prompt]", text: "Talk to Satō Yumiko"
      talk("はじめまして。アリスです。", language: "Japanese") do
        assert_selector ".pl-talk__line--npc [lang=ja]", text: "はじめまして。 わたし は さとう です。"
        assert_selector ".pl-talk__line--note", text: "Satō Yumiko gives you a pair of slippers."
        assert_accessible within: "dialog[data-testid=conversation]"
        find("button.pl-word", text: "わたし").click
        within("[data-testid=gloss]") { assert_selector "dd[lang=ja-Latn]", text: "watashi" }
        press :escape
      end

      pali_menu do
        choose "Rōmaji: Nihongo", allow_label_click: true
        assert_accessible within: "#pl-menu"
      end
      press :escape
      page.execute_script("document.querySelector('#pl-game canvas').focus()")
      press :space
      within("dialog[data-testid=conversation][open]") { assert_selector ".pl-talk__line--npc [lang=ja-Latn]", text: "hajimemashite. watashi wa satō desu." }
      press :escape

      pali_menu { choose "Japanese: 日本語", allow_label_click: true }
      learn_japanese "Alice", to_level: 3
      visit current_path
      assert_pali_ready
      press :space
      within "dialog[data-testid=conversation][open]" do
        assert_selector ".pl-talk__line--npc ruby", text: "佐藤"
        assert_selector ".pl-talk__line--npc ruby rt", text: "さとう"
        assert_accessible within: "dialog[data-testid=conversation]"
      end
    end
  end

  # Known words enough for +to_level+ (Pali::Learner).
  def learn_japanese(name, to_level:)
    japanese = Pali::Language.fetch("ja")
    player = pali_player(name)
    (1..400).each_slice(50) do |numbers|
      break if Pali::Learner.for(player, japanese).level >= to_level

      numbers.each do |i|
        word = [ { "text" => "語#{i}", "lemma" => "語#{i}", "reading" => "ご", "gloss" => "word" } ]
        5.times { Pali::Vocab.count(player, japanese, said: word, heard: word, source: "jp_manager") }
      end
    end
    assert_equal to_level, Pali::Learner.for(player, japanese).level
  end
end
