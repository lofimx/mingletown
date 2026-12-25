require "application_system_test_case"

# The Pali speech lab (admin only), in Chromium: the text in every form, a
# cloud voice speaking it (OpenRouter faked in this process, which also runs
# the test server), recording Chromium's fake microphone, a recogniser and
# the clean-up, and saving a consented clip.
class PaliSpeechLabTest < ApplicationSystemTestCase
  include MingletownSystemHelpers
  include AxeHelpers
  include FakeOpenRouter::Helpers

  TTS = Rails.root.join("test/fixtures/files/pali/speech_models.json").read
  STT = Rails.root.join("test/fixtures/files/pali/transcription_models.json").read

  setup { claimed("Ada").update!(admin: true) }

  def fake
    reply = ->(json) { { model: "m", choices: [ { message: { content: json.to_json } } ], usage: { cost: 0.0001 } } }
    FakeOpenRouter.new
                  .on("audio/speech/models", body: TTS).on("audio/transcriptions/models", body: STT).on("models", body: { data: [] })
                  .on("audio/speech", body: lab_wav(0.4), content_type: "audio/wav")
                  .on("audio/transcriptions", body: { text: "बुद्धं सरणं गच्छामि", usage: { seconds: 1, cost: 0.0001 } })
                  .on("chat/completions", body: reply.(text: "buddhaṃ saraṇaṃ gacchāmi", changed: false))
  end

  test "an admin tries a voice and a recogniser, and keeps a consented recording" do
    with_open_router(fake) do |open_router|
      log_in_as "Ada", password: "hunter2hunter2"
      visit pali_admin_speech_path
      assert_selector "h1", text: "Pali speech lab"
      assert_selector "#mt-loading", visible: :hidden # faded out, so axe doesn't check it mid-fade

      fill_in "Line (IAST, Velthuis or Devanagari)", with: "buddha.m sara.na.m gacchaami."
      assert_selector "#pl-lab-latin", text: "buddhaṃ saraṇaṃ gacchāmi."
      assert_selector "#pl-lab-devanagari", text: "बुद्धं सरणं गच्छामि।"
      assert_selector "#pl-lab-ipa", text: "bʊddʰəm səɾəɳəm ɡəccʰaːmɪ."
      check "Stress marks (Pali and Sanskrit)"
      assert_selector "#pl-lab-ipa", text: "bˈʊddʰəm sˈʌɾəɳəm ɡəccʰˈaːmɪ."
      assert_accessible

      select "hexgrad: Kokoro 82M", from: "Engine"
      select "af_aoede", from: "Voice"
      select "Devanagari text", from: "Feed it"
      click_on "Speak"
      assert_selector "#pl-lab-speak-status", text: "hexgrad: Kokoro 82M: spoken"
      assert_selector "#pl-lab-player:not([hidden])"
      assert_equal "बुद्धं सरणं गच्छामि।", open_router.sent("audio/speech").find { it.method == :post }.json["input"]

      click_on "Record"
      assert_selector "#pl-lab-record[aria-pressed=true]", text: "Stop"
      sleep 1
      click_on "Stop"
      assert_selector "#pl-lab-record-status", text: /Recorded \d\.\d s/

      assert_selector "#pl-lab-listen-language", text: "Pali"
      assert_selector "label[for=pl-lab-expected]", text: "in Pali"
      assert_no_checked_field "Send the expected text and known words as a hint"
      select "OpenAI: GPT-4o Transcribe, takes keyterms", from: "Recogniser"
      click_on "Transcribe"
      within "#pl-lab-results" do
        assert_selector "td", text: "बुद्धं सरणं गच्छामि (buddhaṃ saraṇaṃ gacchāmi)"
        assert_selector "td", text: "0%", count: 2
      end
      wav = Base64.decode64(open_router.sent("audio/transcriptions").find { it.method == :post }.json.dig("input_audio", "data"))
      assert Pali::Speech::Wav.lab_format?(Pali::Speech::Wav.info(wav)), "the browser sends a 16 kHz mono WAV"

      fill_in "Speaker (as they want to be credited)", with: "Ada"
      choose "fluent in this language"
      click_on "Save to the eval set"
      assert_selector "#pl-lab-clip-status", text: "Not saved: Consent is needed"
      check Pali::SpeechClip::CONSENT
      click_on "Save to the eval set"
      assert_selector "#pl-lab-clip-status", text: /Saved as recording \d+/
      within("#pl-lab-clips") { assert_selector "td", text: "buddhaṃ saraṇaṃ gacchāmi." }
      assert_equal "fluent", Pali::SpeechClip.sole.fluency
      assert_accessible

      click_on "Delete recording #{Pali::SpeechClip.sole.id}"
      assert_selector "#pl-lab-clip-status", text: "deleted"
      assert_empty Pali::SpeechClip.all
    end
  end

  test "a blind comparison saves a rating per voice and shows the summary" do
    with_open_router(fake) do
      log_in_as "Ada", password: "hunter2hunter2"
      visit pali_admin_speech_path
      assert_selector "#pl-lab-candidate-0-engine option", text: "hexgrad: Kokoro 82M"
      select "hexgrad: Kokoro 82M", from: "Voice 1: engine"
      select "Google: Gemini 3.8 Flash TTS", from: "Voice 2: engine"
      click_on "Start the comparison"
      assert_selector "#pl-lab-compare-status", text: "Ready: play A, B"
      within("fieldset", text: "Voice A") { choose "4" }
      within("fieldset", text: "Voice B") { choose "2" }
      click_on "Save ratings"
      assert_selector "#pl-lab-compare-status", text: /Saved\. A was .+ \(4\); B was .+ \(2\)/
      within("#pl-lab-summary") { assert_selector "tr", count: 3 } # the header and one row per voice
      assert_equal [ 2, 4 ], Pali::SpeechRating.order(:score).pluck(:score)
    end
  end

  test "Kitten TTS speaks our phonemes in the browser (where its files are installed)" do
    nano = Pali::Speech::Config.current.browser.find { it.id == "kitten-nano" }
    skip "run script/pali/import_speech.sh kitten-nano to try the engine itself" unless nano.installed?

    log_in_as "Ada", password: "hunter2hunter2"
    visit pali_admin_speech_path
    select "Kitten TTS 2 Nano", from: "Engine"
    assert_selector "#pl-lab-voice option", text: "Priya"
    click_on "Speak"
    assert_selector "#pl-lab-speak-status", text: /Kitten TTS 2 Nano: spoken \(\d+\.\d s\)/, wait: 60
    assert_selector "#pl-lab-download:not([hidden])[download='pali-pi.wav']"
  end

  # +engine+ (if its files are installed) speaks +line+ here in the browser;
  # with SPEECH_TIMES=1, says how long each of three goes took.
  def speaks(language, engine, line, ipa:)
    info = Pali::Speech::Config.current.browser.find { it.id == engine }
    skip "run script/pali/import_speech.sh #{engine} to try the engine itself" unless info.installed?

    log_in_as "Ada", password: "hunter2hunter2"
    visit pali_admin_speech_path
    assert_selector "#pl-lab-candidate-0-engine option", minimum: 2 # the engines are all listed
    choose language
    select info.label, from: "Engine"
    fill_in "pl-lab-line", with: line
    assert_selector "#pl-lab-ipa", text: ipa
    (ENV["SPEECH_TIMES"] ? 3 : 1).times do
      page.execute_script("document.querySelector('#pl-lab-speak-status').textContent = ''")
      started = Time.current
      click_on "Speak"
      assert_selector "#pl-lab-speak-status", text: /: spoken \(\d+\.\d s\)/, wait: 90
      puts "#{engine}: #{find("#pl-lab-speak-status").text}, after #{(Time.current - started).round(1)} s" if ENV["SPEECH_TIMES"]
    end
    kept = evaluate_async_script("const done = arguments[arguments.length - 1]; caches.keys().then((names) => caches.open(names[0])).then((c) => c.keys()).then((files) => done(files.map((f) => f.url)))")
    assert info.files.grep(/onnx$/).any? { |model| kept.any? { it.end_with?("/#{engine}/#{model}") } }, "the model is kept for next time: #{kept}"
  end

  test "Kitten speaks French in the browser, through espeak-ng's phonemes" do
    speaks "French", "kitten-mini", "Bonjour, il fait froid ce matin.", ipa: /ʒ/
  end

  test "an admin sees what the cloud calls used" do
    rae = Pali::CloudUsage::Account.new(service: "npc", username_key: "rae")
    Pali::CloudUsage.add(rae, model: "anthropic/claude-haiku-5.5", usage: { "cost" => 0.0125, "prompt_tokens" => 12_000, "completion_tokens" => 900 })
    Pali::CloudUsage.add(rae.with(service: "lab", username_key: "ada"), model: "vendor/voice")
    Pali::CloudUsage.add(rae, model: "anthropic/claude-haiku-5.5", usage: { "cost" => 0.01 }, now: 40.days.ago)
    log_in_as "Ada", password: "hunter2hunter2"
    visit pali_admin_usage_path
    assert_selector "h2", text: "By service"
    assert_selector "th[scope=row]", text: "Speech lab"
    assert_selector "nav[aria-label=Months] a", count: 2
    assert_selector "#mt-loading", visible: :hidden
    page.save_screenshot("#{ENV["SHOTS"]}/usage.png") if ENV["SHOTS"]
    assert_accessible
  end

  test "Pico, the world's French voice, speaks" do
    speaks "French", "kitten-pico", "Bonjour, il fait froid ce matin.", ipa: /ʒ/
  end

  test "Kitten speaks Japanese in the browser, from its kana" do
    speaks "Japanese", "kitten-mini", "今日[きょう] は 寒い[さむい] です ね。", ipa: /k/
  end

  test "the lab passes axe in the dark scheme at phone width" do
    with_open_router(fake) do
      page.current_window.resize_to(390, 844)
      emulate_media("dark")
      log_in_as "Ada", password: "hunter2hunter2"
      visit pali_admin_speech_path
      assert_selector "#pl-lab-candidate-0-engine option", text: "hexgrad: Kokoro 82M"
      assert_selector "#mt-loading", visible: :hidden
      assert_accessible
    ensure
      page.current_window.resize_to(1280, 800)
    end
  end

  test "everyone else gets a 404" do
    claimed("Pat")
    log_in_as "Pat", password: "hunter2hunter2"
    assert_equal 404, http_status(pali_admin_speech_path)
  end
end
