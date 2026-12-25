# The step after any recogniser: what it heard, rewritten as what the learner
# most likely said, in canonical text. It may only fix recognition errors,
# choosing among words that sound like what was heard (preferring the ones
# the learner was expected to say and knows), never the learner's grammar.
# Pure: builds the messages and parses the reply.
module Pali::Speech::Cleanup
  Result = Data.define(:text, :changed)

  SCHEMA = {
    type: "object",
    properties: { text: { type: "string" }, changed: { type: "boolean" } },
    required: %w[ text changed ],
    additionalProperties: false
  }.freeze

  module_function

  def messages(language:, heard:, expected: nil, known: [])
    script = language.latin? ? "IAST" : "Devanagari"
    system = <<~PROMPT.strip
      A speech recogniser transcribed a learner of #{language.name} speaking to a character in a language-learning game. Recognisers don't know #{language.name} well: they write it in the wrong script, split or join words, and hear similar-sounding words. Rewrite the transcript as what the learner most likely said, in #{language.name} in #{script}.

      Rules:
      - Fix only what the recogniser got wrong. Each word you write must sound like what was heard.
      - Prefer the expected words and the words the learner knows, when they sound like what was heard.
      - Never fix the learner's own mistakes (wrong endings, wrong word order, a wrong word that was clearly said); never add or drop words.
      - If you can't tell, keep what was heard, in #{script}.

      Answer with JSON: `text` (the transcript) and `changed` (true if you changed any word, not just the script).
    PROMPT
    user = [ "Heard: #{heard}",
             ("Expected (roughly): #{expected}" if expected.present?),
             ("Words the learner knows: #{known.join(", ")}" if known.any?) ].compact.join("\n")
    [ { role: "system", content: system }, { role: "user", content: user } ]
  end

  # The cleaned text in canonical form (IAST for Pali and Sanskrit, ISO 15919
  # for Hindi), or nil when the reply isn't the JSON asked for.
  def parse(json, language:)
    data = JSON.parse(json.to_s.strip.delete_prefix("```json").delete_prefix("```").delete_suffix("```"))
    return unless data.is_a?(Hash) && data["text"].is_a?(String) && [ true, false ].include?(data["changed"])

    Result.new(text: Pali::Script.normalise(data["text"].strip, language), changed: data["changed"])
  rescue JSON::ParserError
    nil
  end

  def clean(llm, model:, language:, heard:, expected: nil, known: [])
    completion = llm.complete(model:, messages: messages(language:, heard:, expected:, known:), schema: SCHEMA, schema_name: "cleanup",
                                       **Pali::ModelParameters.filter(model, { temperature: 0 }))
    parse(completion.content, language:) or raise Pali::OpenRouter::Error.new("no clean-up in the reply", retryable: true)
  end
end
