# Decides a doubtful quest step ("the learner explained the way to the
# well"): the LLM may propose step_done, but when the facts can't be checked
# by the server, the judge model reads the step's rubric and the transcript
# and answers yes or no. Pure: builds messages, parses the verdict.
module Pali::Judge
  Verdict = Data.define(:done, :reason)

  SCHEMA = {
    type: "object",
    properties: { done: { type: "boolean" }, reason: { type: "string" } },
    required: %w[ done reason ],
    additionalProperties: false
  }.freeze

  module_function

  # transcript: [{speaker: "learner" | "npc", text:}], oldest first.
  def messages(language:, rubric:, transcript:)
    system = <<~PROMPT.strip
      You judge a language-learning game. A learner of #{language.name} is talking with a character, and you decide whether the learner has done one step of a task. Judge only by what was said in the transcript; the learner's #{language.name} need not be perfect, only clear enough that a patient native speaker would understand it. Judge what the learner did, not their exact words: when the step also describes the scene (what for, or what happens meanwhile), they needn't say that part. Answer with JSON: `done` (true or false) and `reason` (one short English sentence).
    PROMPT
    lines = transcript.map { "#{it[:speaker] == "npc" ? "NPC" : "Learner"}: #{it[:text]}" }.join("\n")
    [ { role: "system", content: system }, { role: "user", content: "The step: #{rubric}\n\nThe transcript:\n#{lines}" } ]
  end

  def parse(json)
    data = JSON.parse(json.to_s.strip.delete_prefix("```json").delete_prefix("```").delete_suffix("```"))
    Verdict.new(done: data["done"], reason: data["reason"].to_s) if data.is_a?(Hash) && [ true, false ].include?(data["done"])
  rescue JSON::ParserError
    nil
  end
end
