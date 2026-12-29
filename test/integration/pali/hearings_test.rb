require "test_helper"

# Push-to-talk in the world (phase 7): Pali::HearingsController and
# Pali::Listening, with OpenRouter faked.
class Pali::HearingsTest < ActionDispatch::IntegrationTest
  include FakeOpenRouter::Helpers

  STT = { data: [ { id: "mistralai/voxtral-small-24b-2507-stt", name: "Voxtral Small" },
                  { id: "nvidia/nemotron-3.5-transcribe", name: "Nemotron 3.5 Transcribe",
                    output_modalities: [ { type: "transcription", supported_parameters: { keyterms: { type: "array" } } } ] } ] }.freeze

  setup { pali_space }

  def enter(name = "Pat")
    log_in name
    post pali_character_path, params: { character: "indigo" }
    Pali::Player.find_by!(username_key: name.downcase)
  end

  def wav_upload(bytes = lab_wav) = Rack::Test::UploadedFile.new(StringIO.new(bytes), "audio/wav", original_filename: "clip.wav")

  def fake(text: "namo tassa", cost: 0.0002)
    FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("audio/transcriptions", body: { text:, usage: { seconds: 1, cost: } })
  end

  test "what you said comes back as canonical text, script changed and nothing else; the clip is counted, and what was heard noted" do
    player = enter
    with_open_router(fake(text: "बुद्धं सरणं गच्छामी")) do |open_router|
      post pali_hearings_path, params: { audio: wav_upload, language: "pi", npc: "potter" }
      assert_response :success
      assert_equal({ "text" => "बुद्धं सरणं गच्छामी", "canonical" => "buddhaṃ saraṇaṃ gacchāmī", "id" => Pali::Hearing.sole.id }, response.parsed_body) # the learner's ī stays
      sent = open_router.sent("audio/transcriptions").find { it.method == :post }.json
      assert_equal "mistralai/voxtral-small-24b-2507-stt", sent["model"] # the Pali default
      assert_not sent.key?("prompt"), "never a sentence to echo"
    end
    hearing = Pali::Hearing.sole
    assert_equal [ player, "pi", "stt:mistralai/voxtral-small-24b-2507-stt" ], [ hearing.player, hearing.language, hearing.engine ]
    assert_in_delta 0.0002, hearing.cost.to_f
  end

  test "Hindi goes to its own recogniser, helped by the NPC's name and the words you know" do
    player = enter
    Pali::Vocab.create!(player:, language: "hi", lemma: "रसोई", gloss: "kitchen", produced: 1, source: "cook", first_seen_at: 1.day.ago, last_seen_at: 1.day.ago)
    Pali::Vocab.create!(player:, language: "hi", lemma: "कटोरा", gloss: "bowl", seen: 1, source: "cook", first_seen_at: 1.day.ago, last_seen_at: 1.day.ago) # not known yet
    with_open_router(fake(text: "नमस्ते")) do |open_router|
      post pali_hearings_path, params: { audio: wav_upload, language: "hi", npc: "cook" }
      assert_equal "namaste", response.parsed_body["canonical"]
      sent = open_router.sent("audio/transcriptions").find { it.method == :post }.json
      assert_equal "nvidia/nemotron-3.5-transcribe", sent["model"]
      assert_equal [ "सुनीता", "राई", "रसोई" ], sent["keyterms"]
    end
  end

  test "the words the NPC has just said to you are hints, latest first; not to anyone else, nor in another language" do
    player = enter
    cook = Pali::Persona.fetch("cook")
    say = lambda do |who, language, *words|
      Pali::Conversation.with(who, cook).utterances.create!(speaker: "npc", language:, text: words.join(" "), tokens: [ *words, "!" ].map { { "text" => it, "lemma" => it } })
    end
    say.(player, "hi", "पुराना")
    say.(player, "hi", "रोटी", "गरम")
    say.(player, "hi", "आग")
    say.(player, "pi", "aggi")
    say.(Pali::Player.for(username("Quinn")), "hi", "नमक")
    with_open_router(fake(text: "आग")) do |open_router|
      post pali_hearings_path, params: { audio: wav_upload, language: "hi", npc: "cook" }
      sent = open_router.sent("audio/transcriptions").find { it.method == :post }.json
      assert_equal [ "सुनीता", "राई", "आग", "रोटी", "गरम" ], sent["keyterms"]
    end
  end

  test "only 16 kHz mono WAVs, and not too long" do
    enter
    with_open_router(fake) do
      post pali_hearings_path, params: { audio: wav_upload(lab_wav(0.5, rate: 48_000)), language: "pi" }
      assert_equal [ 422, "format" ], [ response.status, response.parsed_body["error"] ]
      post pali_hearings_path, params: { audio: wav_upload(lab_wav(16)), language: "pi" }
      assert_equal [ 422, "too_long" ], [ response.status, response.parsed_body["error"] ]
    end
    assert_empty Pali::Hearing.all
  end

  test "past the day's limit, or once OpenRouter says our money is spent, you're not heard (and can still type)" do
    player = enter
    3.times { Pali::Hearing.create!(player:, language: "pi", engine: "x", cost: 0) } # the test config allows 3 a day
    with_open_router(fake) do |open_router|
      post pali_hearings_path, params: { audio: wav_upload, language: "pi" }
      assert_equal [ 429, "tired" ], [ response.status, response.parsed_body["error"] ]
      assert_empty open_router.sent("audio/transcriptions")
    end
    Pali::Hearing.delete_all
    spent = FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("audio/transcriptions", status: 403, body: { error: { message: "Key limit exceeded (monthly limit)." } })
    with_open_router(spent) do
      post pali_hearings_path, params: { audio: wav_upload, language: "pi" }
      assert_equal "tired", response.parsed_body["error"]
    end
  end

  test "a recogniser that fails, or no OpenRouter at all, is said plainly" do
    enter
    with_open_router(FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("audio/transcriptions", status: 500, body: { error: { message: "down" } })) do
      post pali_hearings_path, params: { audio: wav_upload, language: "pi" }
      assert_equal [ 502, "not_heard" ], [ response.status, response.parsed_body["error"] ]
    end
    post pali_hearings_path, params: { audio: wav_upload, language: "pi" }
    assert_equal [ 503, "unavailable" ], [ response.status, response.parsed_body["error"] ]
  end

  test "the map page carries the world's voices (never lab-only ones) and, with OpenRouter, where to be heard" do
    enter
    get pali_space_map_path(pali_space, pali_space.home_map)
    game = css_select("#pl-game").sole
    speech = JSON.parse(game["data-speech"])
    assert_equal %w[ kitten-nano kitten-pico kitten-mini browser-voice ], speech["browser"].map { it["id"] }
    assert_equal({ "engine" => "kitten-nano", "voice" => "priya" }, speech.dig("defaults", "pi"))
    assert_nil game["data-hearings-url"]
    with_open_router do
      get pali_space_map_path(pali_space, pali_space.home_map)
      assert_equal pali_hearings_path, css_select("#pl-game").sole["data-hearings-url"]
    end
  end
end
