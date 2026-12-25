# Listening through an audio-in chat model (Gemini, Qwen Omni): the clip and
# what the learner was probably saying, answered as JSON in the language's
# script. Pure: builds the messages and parses the reply.
module Pali::Speech::AudioChat
  SCHEMA = {
    type: "object",
    properties: { text: { type: "string" } },
    required: %w[ text ],
    additionalProperties: false
  }.freeze

  module_function

  def messages(language:, audio:, format:, expected: nil, known: [])
    script = language.iast? ? "IAST (Latin letters with diacritics: ā ī ū ṛ ṃ ṅ ñ ṭ ḍ ṇ ś ṣ ḥ)" : language.script_name
    system = <<~PROMPT.strip
      You transcribe a learner of #{language.name} speaking to a character in a language-learning game. Write exactly the words you hear, in #{script}, as the learner said them: don't translate, don't correct their grammar, and don't add words. If a word is unclear, write the closest #{language.name} word it sounds like. Answer with JSON: `text`.
    PROMPT
    context = [ ("The learner was probably saying something like: #{expected}" if expected.present?),
                ("Words the learner knows: #{known.join(", ")}" if known.any?) ].compact.join("\n")
    content = [ { type: "text", text: context.presence || "Transcribe the clip." },
                { type: "input_audio", input_audio: { data: Base64.strict_encode64(audio), format: } } ]
    [ { role: "system", content: system }, { role: "user", content: } ]
  end

  def parse(json)
    data = JSON.parse(json.to_s.strip.delete_prefix("```json").delete_prefix("```").delete_suffix("```"))
    data["text"].to_s.strip if data.is_a?(Hash) && data["text"].is_a?(String)
  rescue JSON::ParserError
    nil
  end

  def transcribe(llm, model:, language:, audio:, format:, expected: nil, known: [])
    completion = llm.complete(model:, messages: messages(language:, audio:, format:, expected:, known:), schema: SCHEMA, schema_name: "transcript")
    text = parse(completion.content) or raise Pali::OpenRouter::Error.new("no transcript in the reply", retryable: true)
    Pali::Speech::Transcript.new(text:, seconds: nil, cost: completion.cost, ms: completion.ms)
  end
end
