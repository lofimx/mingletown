require "application_system_test_case"

# Voice in the world (plans/2026-12-24-pali-first-pass.md, phase 7), in a
# real browser with OpenRouter faked: NPC replies spoken (and heard again,
# slowly), the voices switch remembered, and push-to-talk from Chromium's
# fake microphone into the text box, for the learner to check and Say.
class PaliVoiceTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include AxeHelpers
  include FakeOpenRouter::Helpers

  REPLY = { say: [ { text: "Āvuso", lemma: "āvuso", gloss: "friend", grammar: "voc." }, { text: "!", lemma: nil, gloss: nil, grammar: nil } ],
            heard: [], gesture: "smiles", events: [] }.to_json
  STT = { data: [ { id: "mistralai/voxtral-small-24b-2507-stt", name: "Voxtral Small" } ] }.freeze

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
    @fake = FakeOpenRouter.new.on("chat/completions", content_type: "text/event-stream") { FakeOpenRouter.sse(REPLY) }
                              .on("audio/transcriptions/models", body: STT)
                              .on("audio/transcriptions", body: { text: "namo tassa", usage: { seconds: 1, cost: 0.0001 } })
                              .on("models", body: { data: [] })
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def talk_to_the_potter
    pali_player("Alice").update!(x: 14.0, z: 10.0, facing: 0.0) # in her yard, facing Bhaddā
    visit pali_space_map_path(pali_space, pali_space.home_map)
    assert_pali_ready
    press :space
    assert_selector "dialog[data-testid=conversation][open]"
  end

  def say(text)
    fill_in "Your reply, in Pali", with: text
    click_on "Say"
    assert_selector ".pl-talk__line--npc", text: "Āvuso"
  end

  test "an NPC's reply is spoken, and can be heard again slowly; switched off, it isn't, and that's remembered" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      talk_to_the_potter
      within("dialog[data-testid=conversation][open]") do
        assert_selector "button[aria-label=Voices][aria-pressed=true]"
        say "Namo."
      end
      assert_selector "dialog[data-spoken='#{Pali::Utterance.where(speaker: 'npc').last.id}']"
      within "dialog[data-testid=conversation][open]" do
        assert_selector "button[aria-label='Hear it again, slowly']"
        assert_accessible(within: "dialog[data-testid=conversation]")

        click_on "Voices"
        assert_selector "button[aria-label=Voices][aria-pressed=false]"
      end
      page.execute_script("document.querySelector('dialog[data-testid=conversation]').removeAttribute('data-spoken')")
      within("dialog[data-testid=conversation][open]") { say "Sādhu." }
      assert_no_selector "dialog[data-spoken]"

      talk_to_the_potter # a new page: still off
      assert_selector "button[aria-label=Voices][aria-pressed=false]"
    end
  end

  test "in Québec, a reply is spoken in French, by the slower voice if you choose it in Settings, saying it's on its way" do
    skip "Kitten's French isn't installed (script/pali/import_speech.sh kitten-mini)" unless Pali::Speech::Config.current.browser.find { it.id == "kitten-mini" }.installed?

    french = { say: [ { text: "Bonjour", lemma: "bonjour", gloss: "hello", grammar: "interj." }, { text: "!", lemma: nil, gloss: nil, grammar: nil } ], heard: [], gesture: "waves", events: [] }.to_json
    @fake.on("api/v1/chat/completions", content_type: "text/event-stream") { FakeOpenRouter.sse(french) }
    with_open_router(@fake) do
      enter_pali_as "Alice", begin_in: "Québec"
      world = current_path
      visit settings_path
      within("[data-voice-choice]") do
        assert find("input[value='']").checked?
        find("input[value=kitten-mini]").choose
      end
      assert_accessible within: "[data-world-settings=pali]"
      visit settings_path
      assert_selector "[data-voice-choice] input[value=kitten-mini]:checked"
      if ENV["SHOTS"]
        execute_script("document.querySelector('#pl-voices').scrollIntoView()")
        page.save_screenshot("#{ENV["SHOTS"]}/settings.png")
      end
      visit world
      pali_player("Alice").update!(x: 5.0, z: 7.0, facing: Math::PI) # in the dining hall, before Jean-Robert
      visit current_path
      assert_selector "#pl-game[data-welcome=played], #pl-game[data-welcome=waiting]", wait: 60 # Mini makes it
      press :space
      within("dialog[data-testid=conversation][open]") do
        fill_in "Your reply, in French", with: "Bonjour!"
        click_on "Say"
        assert_selector ".pl-talk__line--npc [lang=fr-CA]", text: "Bonjour!"
      end
      assert_selector "dialog[data-spoken='#{Pali::Utterance.where(speaker: 'npc').last.id}']", wait: 30
      within("dialog[data-testid=conversation][open]") do # Mini takes some seconds: his words are there, his voice is coming
        assert_selector "[data-testid=voice-coming]"
        assert_selector "[role=status]", text: "Jean-Robert Pierre is about to speak…"
        frames = evaluate_async_script("const done = arguments[arguments.length - 1]; let n = 0; const from = performance.now(); (function next() { n++; performance.now() - from < 1500 ? requestAnimationFrame(next) : done(n); })()")
        assert_operator frames, :>=, 3, "the world goes on while the voice is made"
        assert_selector "[data-testid=voice-coming]", wait: 0 # those frames were during it, not after
        assert_no_selector "[data-testid=voice-coming]", wait: 60
        assert_selector "[role=status]", exact_text: ""
      end
    end
  end

  test "push-to-talk, reviewing: what you said goes into the box, to check and Say; typing still works" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      talk_to_the_potter
      within "dialog[data-testid=conversation][open]" do
        check "Review Before Sending"
        click_on "Speak"
        assert_selector "button[aria-pressed=true][aria-label='Stop, and have it heard']"
        assert_selector "[role=status]", text: "Listening"
        sleep 1 # Chromium's fake microphone says something
        click_on "Stop, and have it heard"
        assert_field "Your reply, in Pali", with: "namo tassa"
        assert_selector "[role=status]", text: "Heard. Check it, then Say."
        assert_selector "button[aria-label=Speak][aria-pressed=false]"
        assert_accessible(within: "dialog[data-testid=conversation]")
        click_on "Say"
        assert_selector ".pl-talk__line--learner", text: "namo tassa"
      end
      sent = @fake.sent("audio/transcriptions").find { it.method == :post }.json
      assert_equal "mistralai/voxtral-small-24b-2507-stt", sent["model"]
      assert_equal 1, Pali::Hearing.where(player: pali_player("Alice")).count
    end
  end

  test "by default, what's heard is said straight away; Review Before Sending is off and remembered" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      talk_to_the_potter
      within "dialog[data-testid=conversation][open]" do
        assert_no_checked_field "Review Before Sending"
        click_on "Speak"
        assert_selector "button[aria-pressed=true][aria-label='Stop, and have it heard']"
        sleep 1
        click_on "Stop, and have it heard"
        assert_selector ".pl-talk__line--learner", text: "namo tassa"
        assert_field "Your reply, in Pali", with: ""
      end
      talk_to_the_potter
      within("dialog[data-testid=conversation][open]") { check "Review Before Sending" }
      talk_to_the_potter
      assert_checked_field "Review Before Sending"
    end
  end

  test "arriving, the voice is loaded with a welcome, played unless voices are off" do
    skip "Kitten isn't installed (script/pali/import_speech.sh kitten-nano)" unless Pali::Speech::Config.current.browser.find { it.id == "kitten-nano" }.installed?

    enter_pali_as "Alice"
    assert_selector "#pl-game[data-welcome=played], #pl-game[data-welcome=waiting]", wait: 30
    page.execute_script("localStorage.setItem('pali.voice', 'off')")
    visit current_path
    assert_selector "#pl-game[data-welcome=made]", wait: 30
  end
end
