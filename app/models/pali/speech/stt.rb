# Cloud speech-to-text: POST /audio/transcriptions with base64 audio. The
# expected words go in as keyterms where the model's listing says it takes
# them, and as the context prompt; the language hint where there is one.
#
# Models refuse hints their listings don't warn of, each with a 400: GPT-4o
# Transcribe refuses keyterms it lists, it and Voxtral refuse language codes
# they don't know (sa), and Parakeet refuses a prompt without a language. So
# on a 400 the hints are dropped in turn (keyterms, then the language, then
# the prompt) until the model answers; the transcript says which went.
module Pali::Speech::Stt
  MAX_KEYTERMS = 100
  HINTS = %i[ keyterms language prompt ].freeze

  def self.request_body(model:, audio:, format:, language: nil, prompt: nil, keyterms: [])
    body = { model: model.id, input_audio: { data: Base64.strict_encode64(audio), format: } }
    body[:language] = language if language.present?
    body[:prompt] = prompt if prompt.present?
    terms = keyterms.compact_blank.uniq.first(MAX_KEYTERMS)
    body[:keyterms] = terms if model.keyterms && terms.any?
    body
  end

  def self.parse(response, dropped: [])
    raise Pali::OpenRouter::Error.from(response) unless response.ok?

    data = response.json
    usage = data["usage"].to_h
    Pali::Speech::Transcript.new(text: data["text"].to_s.strip, seconds: usage["seconds"], cost: usage["cost"], ms: response.ms, dropped:)
  end

  # The full request, then the same with fewer hints after each 400.
  def self.attempts(body)
    sent = HINTS.select { body.key?(it) }
    (0..sent.size).map { |n| body.except(*sent.first(n)) }
  end

  def self.transcribe(client, model:, **options)
    body = request_body(model:, **options)
    tries = attempts(body)
    tries.each_with_index do |attempt, i|
      response = client.post("audio/transcriptions", attempt)
      next if response.status == 400 && i < tries.size - 1

      return parse(response, dropped: HINTS.select { body.key?(it) && !attempt.key?(it) })
    end
  end
end
