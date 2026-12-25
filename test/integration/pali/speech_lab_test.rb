require "test_helper"

class Pali::SpeechLabTest < ActionDispatch::IntegrationTest
  include FakeOpenRouter::Helpers

  TTS = Rails.root.join("test/fixtures/files/pali/speech_models.json").read
  STT = Rails.root.join("test/fixtures/files/pali/transcription_models.json").read

  setup do
    claimed("Ada").update!(admin: true)
    claimed("Pat")
  end

  def log_in_admin = log_in("Ada", password: "hunter2hunter2")

  def wav_upload(bytes = lab_wav) = Rack::Test::UploadedFile.new(StringIO.new(bytes), "audio/wav", original_filename: "clip.wav")

  def chat_reply(json) = { model: "m", choices: [ { message: { content: json.to_json } } ], usage: { cost: 0.001 } }

  test "the lab and its endpoints are hidden from everyone but admins" do
    log_in "Pat", password: "hunter2hunter2"
    get pali_admin_speech_path
    assert_response :not_found
    get pali_admin_speech_clips_path
    assert_response :not_found
    post pali_admin_speech_ratings_path, params: { language: "pi", text: "x", ratings: [] }
    assert_response :not_found
  end

  test "the lab page carries its engines, defaults and consent text" do
    log_in_admin
    get pali_admin_speech_path
    assert_response :success
    lab = JSON.parse(css_select("#pl-lab").sole["data-lab"])
    assert_equal %w[ kitten-nano kitten-pico kitten-mini kokoro piper piper-fr browser-voice ], lab["browser"].map { it["id"] }
    assert_equal "kitten_tts_2_nano_hi.onnx", lab["browser"].first.dig("settings", "model")
    assert_equal false, lab["cloud"] # no key in tests
    assert_equal Pali::SpeechClip::CONSENT, lab["consent"]
    assert_select "p.mt-flash--alert", /OpenRouter isn't configured/
  end

  test "the cloud models come from OpenRouter; a failure is reported, not raised" do
    log_in_admin
    with_open_router(FakeOpenRouter.new.on("audio/speech/models", body: TTS).on("audio/transcriptions/models", body: STT)) do
      get pali_admin_speech_models_path
      json = response.parsed_body
      assert_equal 3, json["tts"].size
      assert_equal "mp3", json["tts"].first["tts_format"]
      assert_equal 2, json["stt"].size
    end
    with_open_router(FakeOpenRouter.new.on("models", status: 503, body: { error: { message: "down" } })) do
      get pali_admin_speech_models_path
      assert_equal "503: down", response.parsed_body["error"]
    end
  end

  test "a cloud line is spoken once and then served from the cache" do
    log_in_admin
    fake = FakeOpenRouter.new.on("audio/speech/models", body: TTS).on("audio/speech", body: "ID3mp3", content_type: "audio/mpeg")
    with_open_router(fake) do
      2.times do |i|
        post pali_admin_speech_speeches_path, params: { model: "hexgrad/kokoro-82m", language: "hi", text: "नमस्ते", voice: "hf_alpha" }
        assert_response :success
        assert_equal "ID3mp3", response.body
        assert_equal "audio/mpeg", response.media_type
        assert_equal (i == 1).to_s, response.headers["X-Pali-Cached"]
      end
      assert_equal 1, fake.sent("audio/speech").count { it.method == :post }
      assert_equal({ "model" => "hexgrad/kokoro-82m", "input" => "नमस्ते", "response_format" => "mp3", "voice" => "hf_alpha" }, fake.sent("audio/speech").find { it.method == :post }.json)
    end
  end

  test "an STT model transcribes a clip with the expected words, then the clean-up makes it canonical" do
    log_in_admin
    fake = FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("models", body: { data: [] })
                            .on("audio/transcriptions", body: { text: "बुद्धं सरणं गच्छामि", usage: { seconds: 0.5, cost: 0.0002 } })
                            .on("chat/completions", body: chat_reply(text: "buddhaṃ saraṇaṃ gacchāmi", changed: false))
    with_open_router(fake) do
      post pali_admin_speech_transcriptions_path, params: { engine: "stt:openai/gpt-4o-transcribe", language: "pi", audio: wav_upload,
                                                              expected: "buddhaṃ saraṇaṃ gacchāmi.", known: "buddha, dhamma", hint: "1", cleanup: "1" }
      assert_response :success
      json = response.parsed_body
      assert_equal "बुद्धं सरणं गच्छामि", json.dig("heard", "text")
      assert_equal "buddhaṃ saraṇaṃ gacchāmi", json["canonical"]
      assert_equal "buddhaṃ saraṇaṃ gacchāmi", json.dig("cleaned", "text")

      sent = fake.sent("audio/transcriptions").find { it.method == :post }.json
      assert_equal %w[ buddhaṃ saraṇaṃ gacchāmi buddha dhamma ], sent["keyterms"]
      assert_not sent.key?("language") # no recogniser lists Pali
      assert_equal "anthropic/claude-haiku-5.5", fake.sent("chat/completions").sole.json["model"]
    end
  end

  test "without the hint box, the expected text and known words reach neither the recogniser nor the clean-up" do
    log_in_admin
    fake = FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("models", body: { data: [] })
                            .on("audio/transcriptions", body: { text: "बुद्धं सरणं गच्छामि" })
                            .on("chat/completions", body: chat_reply(text: "buddhaṃ saraṇaṃ gacchāmi", changed: false))
    with_open_router(fake) do
      post pali_admin_speech_transcriptions_path, params: { engine: "stt:openai/gpt-4o-transcribe", language: "pi", audio: wav_upload,
                                                              expected: "buddhaṃ saraṇaṃ gacchāmi.", known: "buddha, dhamma", cleanup: "1" }
      assert_response :success
      sent = fake.sent("audio/transcriptions").find { it.method == :post }.json
      assert_not sent.key?("prompt")
      assert_not sent.key?("keyterms")
      cleanup = fake.sent("chat/completions").sole.body
      assert_no_match "gacchāmi.", cleanup # the expected line isn't in the clean-up's prompt
      assert_no_match "dhamma", cleanup
    end
  end

  test "a clean-up that fails is said beside what was heard, which still stands" do
    log_in_admin
    fake = FakeOpenRouter.new.on("audio/transcriptions/models", body: STT).on("models", body: { data: [] })
                            .on("audio/transcriptions", body: { text: "namo" })
                            .on("chat/completions", status: 404, body: { error: { message: "No endpoints found that can handle the requested parameters." } })
    with_open_router(fake) do
      post pali_admin_speech_transcriptions_path, params: { engine: "stt:openai/gpt-4o-transcribe", language: "hi", audio: wav_upload, cleanup: "1" }
      assert_response :success
      json = response.parsed_body
      assert_equal "namo", json.dig("heard", "text")
      assert_equal [], json.dig("heard", "dropped")
      assert_nil json["cleaned"]
      assert_match "No endpoints found", json["cleanup_error"]
    end
  end

  test "audio-in chat models must be listed in the config; only lab-format WAVs are sent" do
    log_in_admin
    with_open_router(FakeOpenRouter.new.on("chat/completions", body: chat_reply(text: "namo"))) do |fake|
      post pali_admin_speech_transcriptions_path, params: { engine: "chat:google/gemini-3.8-flash", language: "pi", audio: wav_upload }
      assert_equal "namo", response.parsed_body.dig("heard", "text")

      post pali_admin_speech_transcriptions_path, params: { engine: "chat:some/other-model", language: "pi", audio: wav_upload }
      assert_response :bad_gateway
      post pali_admin_speech_transcriptions_path, params: { engine: "chat:google/gemini-3.8-flash", language: "pi", audio: wav_upload(lab_wav(1, rate: 48_000)) }
      assert_response :unprocessable_content
      assert_equal 1, fake.requests.size
    end
  end

  test "the local recogniser is tried when one is configured" do
    log_in_admin
    with_open_router(FakeOpenRouter.new.on("localhost:9000", body: { text: "namo tassa" }), local_asr_url: "http://localhost:9000/asr") do
      post pali_admin_speech_transcriptions_path, params: { engine: "local", language: "pi", audio: wav_upload }
      assert_equal "namo tassa", response.parsed_body.dig("heard", "text")
    end
    post pali_admin_speech_transcriptions_path, params: { engine: "local", language: "pi", audio: wav_upload }
    assert_response :bad_gateway
  end

  test "a comparison's ratings are saved together, and listed" do
    log_in_admin
    ratings = [ { engine: "kitten-nano", voice: "priya", feed: "phonemes", score: 4 }, { engine: "piper", voice: "pratham", feed: "phonemes", score: 3 } ]
    post pali_admin_speech_ratings_path, params: { language: "pi", text: "namo", ratings: }, as: :json
    assert_response :created
    post pali_admin_speech_ratings_path, params: { language: "pi", text: "namo", ratings: [ ratings.first, ratings.last.merge(score: 9) ] }, as: :json
    assert_response :unprocessable_content
    get pali_admin_speech_ratings_path
    assert_equal [ [ "kitten-nano", 4 ], [ "piper", 3 ] ], response.parsed_body.map { [ it["engine"], it["score"] ] }
  end

  test "clips need consent, are played and deleted by admins, and export as a NeMo dataset" do
    log_in_admin
    post pali_admin_speech_clips_path, params: { audio: wav_upload, language: "pi", transcript: "namo tassa", speaker: "Ada" }
    assert_response :unprocessable_content
    assert_match "tick the box", response.parsed_body["error"]

    post pali_admin_speech_clips_path, params: { audio: wav_upload(lab_wav(0.75)), language: "pi", transcript: "namo tasa", speaker: "Ada", consent: "1",
                                                 fluency: "learner", meant: "namo tassa" }
    assert_response :created
    clip = Pali::SpeechClip.sole
    get audio_pali_admin_speech_clip_path(clip)
    assert_equal "audio/wav", response.media_type
    assert_equal lab_wav(0.75).b, response.body.b

    get export_pali_admin_speech_clips_path(script: "devanagari")
    assert_equal "application/gzip", response.media_type
    files = {}
    Gem::Package::TarReader.new(Zlib::GzipReader.new(StringIO.new(response.body))) { |tar| tar.each { files[it.full_name] = it.read } }
    assert_equal [ "pali-speech/README.txt", "pali-speech/manifest.jsonl", "pali-speech/manifest_pi.jsonl", "pali-speech/audio/pi/#{clip.id}.wav" ], files.keys
    line = JSON.parse(files["pali-speech/manifest_pi.jsonl"])
    assert_equal({ "audio_filepath" => "audio/pi/#{clip.id}.wav", "duration" => 0.75, "text" => "नमो तस", "lang" => "pi", "text_latin" => "namo tasa", "speaker" => "Ada",
                   "fluency" => "learner", "meant_latin" => "namo tassa" }, line)

    post pali_admin_speech_clips_path, params: { audio: wav_upload, language: "pi", transcript: "x", speaker: "Ada", consent: "1", fluency: "native" }
    assert_match "Fluency", response.parsed_body["error"]
    assert_includes files["pali-speech/README.txt"], Pali::SpeechClip::CONSENT

    delete pali_admin_speech_clip_path(clip)
    assert_response :no_content
    assert_empty Pali::SpeechClip.all
    assert_empty ActiveStorage::Blob.all
  end
end
