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

  # Runs +before+ (JavaScript) on her page first, if it's given.
  def talk_to_the_potter(before: nil)
    pali_player("Alice").update!(x: 14.0, z: 10.0, facing: 0.0) # in her yard, facing Bhaddā
    visit pali_space_map_path(pali_space, pali_space.home_map)
    assert_pali_ready
    execute_script(before) if before
    press :space
    assert_selector "dialog[data-testid=conversation][open]"
  end

  def say(text)
    pali_reply text, language: "Pali"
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
        pali_reply "Bonjour!", language: "French"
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
        click_on "Type instead"
        check "Review Before Sending"
        click_on "Speak instead"
        click_on "Speak"
        assert_selector "button[aria-pressed=true][aria-label='Stop, and have it heard']"
        assert_selector "[role=status]", text: "Listening"
        sleep 1 # Chromium's fake microphone says something
        click_on "Stop, and have it heard"
        assert_field "Your reply, in Pali", with: "namo tassa"
        assert_selector "[role=status]", text: "Heard. Check it, then Say."
        assert_no_button "Speak", exact: true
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
        assert_no_checked_field "Review Before Sending", visible: :all
        click_on "Speak"
        assert_selector "button[aria-pressed=true][aria-label='Stop, and have it heard']"
        sleep 1
        click_on "Stop, and have it heard"
        assert_selector ".pl-talk__line--learner", text: "namo tassa"
        assert_button "Speak", exact: true # ready for the next line
      end
      talk_to_the_potter
      within("dialog[data-testid=conversation][open]") do
        click_on "Type instead"
        check "Review Before Sending"
      end
      talk_to_the_potter
      assert_checked_field "Review Before Sending"
    end
  end

  test "she's there, live; the microphone comes first, and stops by itself once you've been quiet; the keyboard takes its place, and is remembered" do
    talk = "dialog[data-testid=conversation]"
    with_open_router(@fake) do
      enter_pali_as "Alice"
      talk_to_the_potter
      assert_selector "#{talk} .pl-talk__person[data-live=true] canvas[data-drawn=true]", visible: :all, wait: 20
      assert_equal "Speak", evaluate_script("document.activeElement.getAttribute('aria-label')")
      assert_no_field "Your reply, in Pali"
      assert_accessible within: talk
      page.save_screenshot(Rails.root.join("tmp/talk.png").to_s)
      # The fake microphone beeps for ever: here it "speaks" for a second, and then is quiet.
      execute_script(<<~JS)
        let from = null;
        AnalyserNode.prototype.getFloatTimeDomainData = (samples) => samples.fill(performance.now() - (from ??= performance.now()) < 1500 ? 0.1 : 0);
      JS
      click_on "Speak"
      assert_selector "#{talk} .pl-talk__chat[data-listening=true]"
      assert_selector "#{talk} [role=status]", text: "Listening… It stops by itself when you do."
      assert_selector ".pl-talk__line--learner", text: "namo tassa", wait: 10 # nobody pressed stop
      assert_selector "#{talk} .pl-talk__chat[data-listening=false]"

      [ [ 390, 844 ], [ 320, 640 ], [ 640, 400 ] ].each do |width, height|
        page.current_window.resize_to(1280, 800) # (from one small size to another, the driver shrinks too far)
        page.current_window.resize_to(width, height)
        assert_equal [ width, width ], evaluate_script("[innerWidth, document.querySelector('#{talk}').scrollWidth]")
        page.save_screenshot(Rails.root.join("tmp/talk-#{width}.png").to_s)
        assert_accessible within: talk
      end
      page.current_window.resize_to(1280, 800)
      click_on "Type instead"
      assert_equal "pl-talk-input", evaluate_script("document.activeElement.id")
      page.save_screenshot(Rails.root.join("tmp/talk-typing.png").to_s)
      talk_to_the_potter
      assert_field "Your reply, in Pali"
      click_on "Speak instead"
      assert_equal "Speak", evaluate_script("document.activeElement.getAttribute('aria-label')")
    end
  end

  # The microphone takes a second and a half to open, as real ones may: how many times it's opened is counted.
  SLOW_MICROPHONE = <<~JS.freeze
    window.opened = 0;
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => { window.opened++; await new Promise((r) => setTimeout(r, 1500)); return open(wanted); };
  JS

  test "it says it's listening only once it is, however often you press; then it's ready at once; and all of it is kept, unless you'd rather not" do
    with_open_router(@fake) do
      enter_pali_as "Alice"
      talk_to_the_potter before: SLOW_MICROPHONE + "navigator.permissions.query = async () => ({ state: 'prompt' });"
      within "dialog[data-testid=conversation][open]" do
        assert_text "What you say is recorded"
        click_on "Speak"
        assert_selector ".pl-talk__mic[data-opening=true]"
        assert_selector "[role=status]", text: "Wait… the microphone is opening."
        assert_accessible within: "dialog[data-testid=conversation]"
        click_on "Speak" # impatient
        assert_selector ".pl-talk__mic[aria-pressed=true]"
        assert_equal 1, evaluate_script("window.opened")
        sleep 1
        click_on "Stop, and have it heard"
        assert_selector ".pl-talk__line--learner", text: "namo tassa", count: 1
        wait_until { Pali::Recording.count == 1 }
        first = Pali::Recording.sole
        assert_equal [ "conversation", "potter", "pi", "heard", "namo tassa" ], [ first.source, first.persona, first.language, first.outcome, first.heard ]
        assert_includes first.doubts, "slow"
        assert_operator first.telemetry["levels"].size, :>, 10
        assert_operator first.telemetry["levels"].max, :>, 0
        assert_operator first.seconds, :>=, 0.9

        assert_selector ".pl-talk__line--npc", text: "Āvuso"
        click_on "Speak"
        assert_selector ".pl-talk__mic[aria-pressed=true]"
        sleep 1
        click_on "Stop, and have it heard"
        wait_until { Pali::Recording.count == 2 }
        assert_equal [ true, 1 ], [ Pali::Recording.last.telemetry["warm"], evaluate_script("window.opened") ]
        assert_operator Pali::Recording.last.telemetry["opened_ms"], :<, 1500
      end

      claimed("Ada").update!(admin: true)
      using_session "Ada" do
        log_in_as "Ada", password: "hunter2hunter2"
        visit pali_admin_recordings_path
        assert_selector "#mt-loading", visible: :hidden
        assert_accessible
        click_on "slow"
        first("td a[href*='/pali/admin/recordings/']").click
        assert_selector "h2", text: "What was really said"
        assert_selector "#mt-loading", visible: :hidden # faded out, so axe doesn't check it mid-fade
        assert_accessible
        fill_in "Every word, as it was said", with: "namo tassa bhagavato"
        click_on "Write it down"
        assert_field "Every word, as it was said", with: "namo tassa bhagavato"
        assert_equal "namo tassa bhagavato", Pali::Recording.first.truth
      end

      visit settings_path
      assert_accessible within: "[data-world-settings=pali]"
      find("[data-keep-recordings]").click
      assert_selector "[data-keep-recordings][aria-checked=false]", text: "Off"
      talk_to_the_potter
      within "dialog[data-testid=conversation][open]" do
        assert_no_text "What you say is recorded"
        click_on "Speak"
        assert_selector ".pl-talk__mic[aria-pressed=true]"
        sleep 1
        click_on "Stop, and have it heard"
        assert_selector ".pl-talk__line--learner", text: "namo tassa", minimum: 3
        sleep 0.5
        assert_equal 2, Pali::Recording.count
      end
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
