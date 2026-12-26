# config/pali/speech.yml as values: the browser engines (with whether their
# files are installed), the cloud settings and the world's defaults.
Pali::Speech::Config = Data.define(:browser, :cloud, :defaults, :local_asr_url) do
  self::INDIC = %w[ pi sa hi ].freeze # what the Hindi voices speak, fed our phonemes

  def self.current = @current ||= load(Rails.application.config_for("pali/speech"))

  def self.load(settings)
    browser = settings.fetch(:browser).map do |id, e|
      files = e.values_at(:model, :voices, :vocab, :config, :tokenizer).compact.flat_map { it.is_a?(Hash) ? it.values : it } +
              (e[:kind] == "piper" ? e[:voice_files].to_h.values.flat_map { [ "#{it}.onnx", "#{it}.onnx.json" ] } : e[:voice_files].to_h.values)
      Pali::Speech::Engine.new(id: id.to_s, label: e.fetch(:label), kind: e.fetch(:kind), licence: e.fetch(:licence), lab_only: e[:lab_only] == true,
                                languages: e.fetch(:languages, self::INDIC), files:, about: e[:about])
    end
    new(browser:, cloud: settings.fetch(:cloud).deep_stringify_keys, defaults: settings.fetch(:defaults).deep_stringify_keys, local_asr_url: settings[:local_asr_url].presence)
  end

  def stt_language(language) = cloud.dig("stt_language", language.code)

  def cleanup_model = Pali::ModelChoice.chosen.fetch("cleanup", default_cleanup_model)

  def default_cleanup_model = cloud.fetch("cleanup_model")

  # Seconds the lab allows each cloud call, the whole call (a slow model
  # once took five minutes).
  def lab_timeout = cloud.fetch("lab_timeout", 30)

  # Seconds the world allows its recogniser, and the longest clip it takes (phase 7).
  def world_timeout = cloud.fetch("world_timeout", 8)

  def world_max_seconds = cloud.fetch("world_max_seconds", 15)

  # What the world's page needs to speak (phase 7): the browser engines a
  # player may be given (never lab-only ones), with the engine's own
  # settings, and the default voice per language.
  def to_world(settings = Rails.application.config_for("pali/speech"))
    { browser: browser.reject(&:lab_only).map { |e| e.to_h.except(:files, :about).merge(url: e.url, installed: e.installed?, settings: settings.dig(:browser, e.id.to_sym)) },
      defaults: defaults.fetch("tts", {}) }
  end

  # The engines a player may prefer (Account settings), those installed here.
  def offered = browser.select { it.about && !it.lab_only && it.installed? }

  def chat_models = Array(cloud["chat_models"])

  # The chat models the lab's comparison set tries (all of them, unless listed).
  def chat_compare = Array(cloud.fetch("chat_compare", chat_models))

  # Published weights by model id: { "licence" => ..., "tier" => "open" | "restricted" }.
  def open_weights = cloud.fetch("open_weights", {})

  # What the lab page needs, as JSON-ready hashes. The engine's own settings
  # (file names, voices) go to the browser, which loads the files itself.
  def to_lab(settings = Rails.application.config_for("pali/speech"))
    { browser: browser.map { |e| e.to_h.except(:files, :about).merge(url: e.url, installed: e.installed?, settings: settings.dig(:browser, e.id.to_sym)) },
      chat_models:, chat_compare:, stt_compare: Array(cloud["stt_compare"]), open_weights:, defaults:, local_asr: local_asr_url.present? }
  end
end
