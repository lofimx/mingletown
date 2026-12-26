# What Insomnia's signs say (signs.yml): simple French, with each word's
# dictionary form, meaning and grammar to look up, as in what NPCs say. A
# map keeps only a sign's text, so its words are found by it: a sign whose
# text isn't one of these has none, and reads as plain text. Pure.
module Pali::Signs
  FILE = Rails.root.join("app/models/pali/signs.yml")
  LANGUAGE = "fr".freeze
  NBSP = "\u00A0".freeze
  # An elided word (l', d') comes apart from the next; a hyphenated one is one word.
  WORD = /\p{L}+(?:-\p{L}+)*'?/

  module_function

  # The texts, by id.
  def all = data.first

  def fetch(id) = all.fetch(id)

  # [ dictionary form, meaning, grammar ] by word or phrase.
  def glossary = data.last

  # For a sign with this +text+: its language and words, or nothing.
  def describe(text) = all.value?(text) ? { "lang" => LANGUAGE, "words" => words(text) } : {}

  # +text+ in order, whole: words and phrases with their meaning, and what's
  # between them with only its text. +also+: more glossary (names).
  def words(text, also: {})
    text.scan(/#{pattern(also)}|[^\p{L}]+/).map do |piece|
      lemma, gloss, grammar = glossary[piece] || also[piece] || glossary[piece.downcase] || glossary[named[piece.downcase]]
      { "text" => piece, "lemma" => lemma, "gloss" => gloss, "grammar" => grammar }.compact
    end
  end

  # Phrases first, longest first, then any word.
  def pattern(also = {})
    (@patterns ||= {})[also.keys] ||= begin
      phrases = [ *glossary.keys, *also.keys ].reject { WORD.match(it)&.to_s == it }.sort_by { -it.length }
      /(?i:#{Regexp.union(phrases).source})(?!\p{L})|#{WORD}/
    end
  end

  def named = @named ||= glossary.keys.index_by(&:downcase)

  def data
    @data ||= YAML.load_file(FILE).then do |file|
      [ file.fetch("signs").transform_values { spaced(it) }.freeze, file.fetch("glossary").freeze ]
    end
  end

  # French punctuation doesn't start a line by itself.
  def spaced(text) = text.gsub(/ (?=[:!?»])|(?<=«) /, NBSP)
end
