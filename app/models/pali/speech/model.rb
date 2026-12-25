# One OpenRouter speech model, as its listing describes it: a TTS model's
# voices, output formats and speed range, or an STT model's keyterm support.
Pali::Speech::Model = Data.define(:id, :name, :kind, :voices, :formats, :speed, :instructions, :keyterms, :languages) do
  # The listing's JSON (/audio/speech/models or /audio/transcriptions/models).
  def self.from_listing(item, kind:)
    output = Array(item["output_modalities"]).find { |o| o.is_a?(Hash) } || {}
    params = output["supported_parameters"].to_h
    voice = params["voice"].to_h
    speed = params["speed"].to_h
    new(id: item.fetch("id"), name: item["name"] || item["id"], kind:,
        voices: voice["type"] == "enum" ? Array(voice["values"]) : [],
        formats: Array(params.dig("response_format", "values")),
        speed: speed["type"] == "range" ? [ speed["min"], speed["max"] ] : nil,
        instructions: params.key?("instructions"),
        keyterms: params.key?("keyterms"),
        languages: output["languages"])
  end

  # The audio format to ask a TTS model for: one a browser plays and that
  # carries its own sample rate (raw pcm doesn't).
  def tts_format = (%w[mp3 opus wav flac] & formats).first

  def speakable? = kind == :tts && tts_format.present?

  def to_h = super.merge(tts_format: kind == :tts ? tts_format : nil)
end
