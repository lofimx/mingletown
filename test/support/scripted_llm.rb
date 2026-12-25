# A stand-in for Pali::Llm in tests of what uses it: answers each call with
# the next scripted content (a String, or an exception to raise), streaming
# a String in small pieces, and records the calls.
class ScriptedLlm
  Call = Data.define(:kind, :model, :messages, :options)

  attr_reader :calls

  def initialize(*answers)
    @answers = answers
    @calls = []
  end

  def stream(model:, messages:, **options)
    content = answer(:stream, model, messages, options)
    content.chars.each_slice(13) { yield it.join }
    completion(content, model)
  end

  def complete(model:, messages:, **options) = completion(answer(:complete, model, messages, options), model)

  # An NPC reply's JSON, from plain words: each word glossed by itself.
  def self.reply(*words, punctuation: ".", heard: [], gesture: nil, events: [])
    say = words.map { { text: it, lemma: it.downcase, gloss: "(#{it})", grammar: "indecl." } }
    say << { text: punctuation, lemma: nil, gloss: nil, grammar: nil } if punctuation
    { say:, heard: heard.map { { text: it, lemma: it.downcase, gloss: "(#{it})", grammar: nil } }, gesture:, events: }.to_json
  end

  private

  def answer(kind, model, messages, options)
    @calls << Call.new(kind:, model:, messages:, options:)
    next_answer = @answers.shift or raise "ScriptedLlm: no answer left for call #{@calls.size}"
    raise next_answer if next_answer.is_a?(Exception)

    next_answer
  end

  def completion(content, model)
    Pali::Llm::Completion.new(content:, model:, prompt_tokens: 1000, completion_tokens: 100, cached_tokens: 0, cost: 0.002, ms: 900)
  end
end
