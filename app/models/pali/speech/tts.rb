# Cloud text-to-speech: POST /audio/speech. The answer is the audio itself.
module Pali::Speech::Tts
  Audio = Data.define(:data, :content_type)

  def self.request_body(model:, input:, voice: nil, speed: nil, instructions: nil)
    body = { model: model.id, input:, response_format: model.tts_format }
    body[:voice] = voice if voice.present?
    body[:speed] = speed.to_f if speed.present? && model.speed && speed.to_f != 1.0
    body[:instructions] = instructions if instructions.present? && model.instructions
    body
  end

  def self.parse(response)
    raise Pali::OpenRouter::Error.from(response) unless response.ok?
    raise Pali::OpenRouter::Error.new("200 with JSON, not audio: #{response.body.to_s[0, 200]}", retryable: false) if response.json?
    raise Pali::OpenRouter::Error.new("200 without audio", retryable: true) if response.body.blank?

    Audio.new(data: response.body.b, content_type: response.content_type.split(";").first)
  end

  def self.speak(client, model:, **options)
    parse(client.post("audio/speech", request_body(model:, **options)))
  end
end
