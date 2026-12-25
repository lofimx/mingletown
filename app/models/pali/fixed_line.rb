# What an NPC says without a model call (config/pali/lines.yml): "tired"
# once a limit is reached, "puzzled" when no good reply could be had. Each
# is a Pali::Reply, so it's shown, glossed and stored like any other.
module Pali::FixedLine
  FILE = Rails.root.join("config/pali/lines.yml")
  KINDS = %w[ tired puzzled ].freeze

  module_function

  def reply(kind, language)
    line = lines.fetch(kind.to_s)
    say = line.fetch(language.code).map { |text, lemma, gloss, grammar, reading| { text:, reading:, lemma:, gloss:, grammar: }.compact }
    Pali::Reply.parse({ say:, heard: [], gesture: line["gesture"], events: [] }.to_json, language:)
  end

  def lines = @lines ||= YAML.load_file(FILE).freeze
end
