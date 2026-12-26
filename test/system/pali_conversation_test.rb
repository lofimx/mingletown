require "application_system_test_case"

# Talking with the Pali world's people (plans/2026-12-24-pali-first-pass.md,
# phase 5), through a real browser, with OpenRouter faked: replies stream in,
# words gloss, and the language switches.
class PaliConversationTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include AxeHelpers
  include FakeOpenRouter::Helpers


  PALI_REPLY = {
    say: [
      { text: "Namo", lemma: "namo", gloss: "greetings", grammar: "indecl." },
      { text: ",", lemma: nil, gloss: nil, grammar: nil },
      { text: "sahāya", lemma: "sahāya", gloss: "friend", grammar: "voc. sg. m." },
      { text: "!", lemma: nil, gloss: nil, grammar: nil },
      { text: "Idha", lemma: "idha", gloss: "here", grammar: "indecl." },
      { text: "ajā", lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." },
      { text: ".", lemma: nil, gloss: nil, grammar: nil }
    ],
    heard: [ { text: "Namo", lemma: "namo", gloss: "greetings", grammar: "indecl." } ],
    gesture: "points at the yard", events: []
  }.freeze

  SANSKRIT_REPLY = {
    say: [ { text: "Namaḥ", lemma: "namas", gloss: "greetings", grammar: "indecl." }, { text: ".", lemma: nil, gloss: nil, grammar: nil } ],
    heard: [], gesture: "smiles", events: []
  }.freeze

  setup do
    pali_space
    # NPC replies are asked for as they would be in production, but run at once.
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
    @fake = FakeOpenRouter.new.on("chat/completions", content_type: "text/event-stream") do |request|
      sanskrit = request.json["messages"].first["content"].include?("You speak only Sanskrit")
      FakeOpenRouter.sse((sanskrit ? SANSKRIT_REPLY : PALI_REPLY).to_json)
    end.on("models", body: { data: [ { id: "deepseek/deepseek-v4.1-flash-1214", supported_parameters: %w[ max_tokens response_format ] } ] })
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  # Into the Village, standing in the potter's yard facing her.
  def enter_by_the_potter
    enter_pali_as "Alice"
    pali_player("Alice").update!(x: 14.0, z: 10.0, facing: 0.0)
    visit current_path
    assert_pali_ready
  end

  test "while the potter thinks, the panel shows it until her answer comes" do
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::TestAdapter.new) # her answer waits
    with_open_router(@fake) do
      enter_by_the_potter
      press :space
      within "dialog[data-testid=conversation][open]" do
        pali_reply "Namo", language: "Pali"
        assert_selector "[data-testid=thinking]"
        assert_selector "[role=status]", text: "Bhaddā is thinking…"
      end
    end
  end

  test "talking to the potter in Pali, glossing her words, then in Sanskrit" do
    with_open_router(@fake) do
      enter_by_the_potter
      assert_selector "[data-testid=action-prompt]", text: /Space\s+Talk to Bhaddā/
      press :space

      within "dialog[data-testid=conversation][open]" do
        assert_selector "h2", text: "Bhaddā"
        assert_no_text "AI model"
        assert_selector "input[type=radio][value=pi]:checked", visible: :all
        assert_equal "Speak", evaluate_script("document.activeElement.getAttribute('aria-label')"), "focus should start on the microphone"
        pali_reply "Namo", language: "Pali"

        assert_selector "[role=log] p", text: "You: Namo"
        assert_selector "[role=log] p", text: "Bhaddā: Namo, sahāya! Idha ajā. points at the yard"
        assert_selector "[role=status]", exact_text: "", wait: 30 # once her voice has been made
      end
      assert_accessible within: "dialog[data-testid=conversation]"

      find("dialog[data-testid=conversation] button.pl-word", text: "ajā").click
      within "[data-testid=gloss]" do
        assert_selector "p", text: "ajā"
        assert_selector "dd", text: "goat"
        assert_selector "dd", text: "nom. sg. f."
      end
      assert_accessible within: "[data-testid=gloss]"
      press :escape
      assert_no_selector "[data-testid=gloss]:popover-open"
      assert evaluate_script("document.activeElement.textContent === 'ajā'"), "focus should return to the word"

      within "dialog[data-testid=conversation][open]" do
        choose "Sanskrit", allow_label_click: true
        assert_selector "h2", text: "Bhadrā"
        pali_reply "Namaḥ", language: "Sanskrit"
        assert_selector "[role=log] p", text: "Bhadrā: Namaḥ. smiles"
      end
      assert_equal "sa", evaluate_script("localStorage.getItem('pali.language.ancient')")

      press :escape
      assert_no_selector "dialog[data-testid=conversation][open]"
      assert evaluate_script("document.activeElement === document.querySelector('#pl-game canvas')"), "focus should return to the world"

      conversation = Pali::Conversation.find_by!(player: pali_player("Alice"), persona: "potter")
      assert_equal [ %w[ learner pi Namo ], %w[ npc pi Namo,\ sahāya!\ Idha\ ajā. ], %w[ learner sa Namaḥ ], %w[ npc sa Namaḥ. ] ],
                   conversation.utterances.map { [ it.speaker, it.language, it.text ] }
      assert_equal 2, @fake.sent("chat/completions").size
      request = @fake.sent("chat/completions").first.json
      assert_equal [ true, 4000, nil ], [ request["stream"], request["max_tokens"], request["reasoning"] ] # only what the model's providers take

      press :space
      assert evaluate_script("document.activeElement.id === 'pl-talk-input'"), "typing is remembered, and focus starts there"
      press :escape
      press :space # reopens where it left off, in Sanskrit, without reading it all out again
      within "dialog[data-testid=conversation][open]" do
        assert_selector "[role=log] p", count: 4
        assert_selector "input[type=radio][value=sa]:checked", visible: :all
      end
    end
  end

  test "words follow the script switch" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      pali_menu { choose "Devanagari: पालि", allow_label_click: true }
      press :escape
      pali_player("Alice").update!(x: 14.0, z: 10.0, facing: 0.0)
      visit current_path
      assert_pali_ready
      press :space
      within "dialog[data-testid=conversation][open]" do
        assert_selector "h2[lang=pi-Deva]", text: "भद्दा"
        pali_reply "Namo", language: "Pali"
        assert_selector "[role=log] p [lang=pi-Deva] button.pl-word", text: "अजा"
      end
      assert_accessible within: "dialog[data-testid=conversation]"
    end
  end
end
