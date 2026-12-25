# OpenRouter's public lists of speech models (no key needed), cached for a
# day. Fetching can fail: the lab then shows the cloud engines as missing.
module Pali::Speech::Catalogue
  PATHS = { tts: "audio/speech/models", stt: "audio/transcriptions/models" }.freeze

  def self.parse(json, kind:)
    Array(JSON.parse(json)["data"]).filter_map do |item|
      model = Pali::Speech::Model.from_listing(item, kind:)
      model if kind == :stt || model.speakable?
    end
  end

  def self.fetch(client, kind:)
    Rails.cache.fetch("pali/speech/catalogue/#{kind}", expires_in: 1.day) do
      response = client.get(PATHS.fetch(kind))
      raise Pali::OpenRouter::Error.from(response) unless response.ok?

      parse(response.body, kind:)
    end
  end
end
