require "application_system_test_case"

# Learning and quests (plans/2026-12-24-pali-first-pass.md, phase 6), in a
# real browser with OpenRouter faked: leading Kāḷī home, Bhaddā's bowl, the
# cook who takes it twenty-five centuries later, and the words you met.
class PaliQuestTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include AxeHelpers
  include FakeOpenRouter::Helpers

  EVENT = { item: nil, quest: nil, step: nil, place: nil }.freeze

  def self.reply(words, events)
    say = words.map { |text, gloss| { text:, lemma: text.downcase, gloss:, grammar: "indecl." } } + [ { text: "!", lemma: nil, gloss: nil, grammar: nil } ]
    { say:, heard: [], gesture: "smiles", events: events.map { EVENT.merge(it) } }.to_json
  end

  NANDA = reply([ [ "Kāḷī", "Blackie (the goat)" ], [ "pāti", "bowl" ] ],
                [ { type: "step_done", quest: "goat", step: "bring" }, { type: "give_item", item: "bowl" } ])
  COOK = reply([ [ "Sādhu", "good" ] ], [ { type: "ask_for", item: "bowl" } ])

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
    @fake = FakeOpenRouter.new.on("chat/completions", content_type: "text/event-stream") do |request|
      FakeOpenRouter.sse(request.json["messages"].first["content"].include?("Your name is Nandā.") ? NANDA : COOK)
    end.on("models", body: { data: [] })
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def stand(x, z, facing, map: "village")
    pali_player("Alice").update!(map: pali_map(map), x:, z:, facing:)
    visit pali_space_map_path(pali_space, pali_map(map))
    assert_pali_ready
  end

  test "leading Kāḷī home: she follows you, Nandā takes her, Bhaddā's bowl goes in your bag, and the words are yours" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      stand(18.0, 6.0, Math::PI) # beside Kāḷī, facing her
      assert_selector "[data-testid=action-prompt]", text: "Lead Kāḷī the goat"
      press :space
      assert_announced "Kāḷī the goat follows you."
      pali_menu do
        click_on "Bag"
        assert_selector "[data-bag] li[data-item=goat]", text: /ajā\s*·\s*ajā/
      end
      press :escape

      stand(19.0, 6.0, Math::PI / 2) # beside Nandā, Kāḷī still behind you
      press :space
      within "dialog[data-testid=conversation][open]" do
        fill_in "Your reply, in Pali", with: "Kāḷī idha!"
        click_on "Say"
        assert_selector ".pl-talk__line--note", text: "Nandā takes Kāḷī the goat."
        assert_selector ".pl-talk__line--note", text: "Nandā gives you a clay bowl."
      end
      press :escape
      assert pali_player("Alice").quest_states.find_by!(quest: "goat").done?

      pali_menu do
        click_on "Bag"
        assert_selector "[data-bag] li[data-item=bowl]", text: /pāti\s*·\s*pātrī/
        assert_no_selector "[data-bag] li[data-item=goat]"
      end
      press :escape
      pali_menu { click_on "Words I know" }
      within "dialog[data-testid=words][open]" do
        assert_selector "h3", text: "Pali · level 1 of 5"
        assert_selector "tbody th", text: "pāti"
        assert_selector "tbody td", text: "bowl"
        assert_selector "tbody td", text: "Nandā"
        assert_selector "h3", text: "Sanskrit · level 1 of 5"
      end
      assert_accessible
    end
  end

  test "at Dhamma Sineru, the cook takes the old clay bowl" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      pali_player("Alice").keep("bowl")
      stand(4.0, 11.0, 0.0, map: "sineru") # in the dining hall, before the cook at her kitchen
      assert_selector "[data-testid=action-prompt]", text: "Sunītā"
      press :space
      within "dialog[data-testid=conversation][open]" do
        choose "Pali"
        fill_in "Your reply, in Pali", with: "Idaṃ pāti."
        click_on "Say"
        assert_selector ".pl-talk__line--note", text: "Sunītā Rāī takes the clay bowl."
      end
      assert_empty pali_player("Alice").bag
    end
  end
end
