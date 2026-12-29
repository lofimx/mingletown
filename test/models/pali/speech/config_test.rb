require "test_helper"

class Pali::Speech::ConfigTest < ActiveSupport::TestCase
  test "the browser engines, with the files each needs" do
    config = Pali::Speech::Config.current
    assert_equal %w[ kitten-nano kitten-pico kitten-mini kokoro piper piper-fr browser-voice ], config.browser.map(&:id)
    piper = config.browser.find { it.id == "piper" }
    assert piper.lab_only
    assert_includes piper.files, "hi_IN-pratham-medium.onnx.json"
    assert_equal %w[ kitten_tts_2_mini_int4.onnx voices_hi.npz voices_fr.npz voices_ja.npz vocab.json config.json ], config.browser.find { it.id == "kitten-mini" }.files
    assert_equal [], config.browser.last.files # the device's voices need none
  end

  test "players may choose among the engines that say what they're like, and Pico has a voice for everyone it can speak for" do
    config = Pali::Speech::Config.current
    assert_equal %w[ kitten-pico kitten-mini browser-voice ], config.browser.select(&:about).map(&:id)
    assert_includes config.offered.map(&:id), "browser-voice" # nothing to install
    stand_ins = Rails.application.config_for("pali/speech").dig(:browser, :"kitten-pico", :stand_ins).stringify_keys
    pico = %w[ priya arjun amelie lea theo baptiste ]
    assert_empty stand_ins.values - pico
    cast = Pali::Persona.all.reject { it.region.key == "japan" }.flat_map { [ it.voice["name"], it.voice["pali"] ] }.compact
    assert_empty cast.uniq - pico - stand_ins.keys
  end

  test "an engine is installed when all its files are there" do
    engine = Pali::Speech::Config.current.browser.first
    Dir.mktmpdir do |dir|
      root = Pathname(dir)
      assert_not engine.installed?(root)
      engine.files.each { root.join(it).write("x") }
      assert engine.installed?(root)
    end
  end

  test "every default names an engine the lab knows, and every language has one" do
    config = Pali::Speech::Config.current
    codes = Pali::Language.all.map(&:code)
    assert_equal codes.sort, config.defaults["tts"].keys.sort
    assert_equal codes.sort, config.defaults["asr"].keys.sort
    config.defaults["tts"].each_value { assert_includes config.browser.map(&:id), it["engine"] }
    assert_equal "anthropic/claude-haiku-5.5", config.cleanup_model
    assert_nil config.stt_language(Pali::Language.fetch("pi"))
    assert_equal "hi", config.stt_language(Pali::Language.fetch("hi"))
    config.defaults["asr"].each_value do |choice|
      kind, id = choice["engine"].split(":", 2)
      assert_includes(kind == "chat" ? config.chat_models : config.to_lab[:stt_compare], id)
    end
    assert_equal "stt:nvidia/nemotron-3.5-transcribe", config.defaults.dig("asr", "hi", "engine")
    closed = config.defaults["asr"].reject { |_, choice| config.open_weights.key?(choice["engine"].delete_prefix("stt:")) }
    assert_equal({ "fr" => { "engine" => "stt:mistralai/voxtral-mini-transcribe-3-1" } }, closed, "open weights, but for French")
    assert_equal "open", config.open_weights.dig("nvidia/nemotron-3.5-transcribe", "tier")
    assert_empty config.chat_compare - config.chat_models
  end

  test "open-weight recognisers carry their licence and tier, and the comparison set lists open ones first" do
    config = Pali::Speech::Config.current
    assert_equal({ "licence" => "MIT", "tier" => "open" }, config.open_weights["openai/whisper-large-v3"])
    assert config.open_weights.values.all? { %w[ open restricted ].include?(it["tier"]) && it["licence"].present? }
    assert_nil config.open_weights["mistralai/voxtral-mini-transcribe-3-1"] # API only: Mistral publishes no weights
    compare = config.to_lab[:stt_compare]
    open = compare.map { config.open_weights.key?(it) }
    assert_equal open.sort_by { it ? 0 : 1 }, open, "open weights first"
    assert_equal config.open_weights, config.to_lab[:open_weights]
  end
end
