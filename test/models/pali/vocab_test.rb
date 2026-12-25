require "test_helper"

class Pali::VocabTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")
  SANSKRIT = Pali::Language.fetch("sa")

  setup { @player = Pali::Player.for(username("Rae")) }

  def word(text, gloss: "(#{text})", lemma: text.downcase) = { "text" => text, "lemma" => lemma, "gloss" => gloss }

  def row(lemma, language: PALI) = @player.vocab.in_language(language).find_by(lemma:)

  test "a turn counts the NPC's words as seen and the learner's own as produced, once a word, per language" do
    Pali::Vocab.count(@player, PALI, said: [ word("Idha"), word("ajā"), word("ajā"), { "text" => ".", "lemma" => nil } ],
                                     heard: [ word("Kahaṃ", lemma: "kahaṃ"), word("goat", gloss: "(English)"), word("ajā") ], source: "potter")
    assert_equal [ 1, 0 ], row("idha").values_at(:seen, :produced)
    assert_equal [ 2, 1, "(ajā)", "potter" ], row("ajā").values_at(:seen, :produced, :gloss, :source)
    assert_equal [ 0, 1 ], row("kahaṃ").values_at(:seen, :produced)
    assert_nil row("goat"), "English isn't counted"
    assert_equal 3, @player.vocab.count

    later = 1.hour.from_now
    Pali::Vocab.count(@player, PALI, said: [ word("Ajā", gloss: "she-goat") ], heard: [], source: "farmer", now: later)
    assert_equal [ 3, "(ajā)", "potter" ], row("ajā").values_at(:seen, :gloss, :source), "the first meaning and meeting stay"
    assert_in_delta later, row("ajā").last_seen_at, 1

    Pali::Vocab.count(@player, SANSKRIT, said: [ word("ajā") ], heard: [], source: "potter")
    assert_equal 1, row("ajā", language: SANSKRIT).seen
  end

  test "a word is known once used, or seen three times" do
    Pali::Vocab.count(@player, PALI, said: [ word("idha"), word("idha"), word("ajā") ], heard: [ word("namo") ], source: "potter")
    assert_equal %w[ namo ], @player.vocab.known.pluck(:lemma)
    Pali::Vocab.count(@player, PALI, said: [ word("idha") ], heard: [], source: "potter")
    assert_equal %w[ idha namo ], @player.vocab.known.pluck(:lemma).sort
    assert row("idha").known?
    assert_not row("ajā").known?
  end

  test "looking a word up counts it, as stored (NFC, lower case)" do
    Pali::Vocab.count(@player, PALI, said: [ word("Ajā") ], heard: [], source: "potter")
    Pali::Vocab.glossed(@player, PALI, "Aja\u0304")
    Pali::Vocab.glossed(@player, PALI, "nothing")
    assert_equal 1, row("ajā").glossed
  end

  test "lemmas: words only, normalised, and not absurdly long" do
    assert_equal "ajā", Pali::Vocab.lemma_of(word("Aja\u0304", lemma: " Aja\u0304 "))
    assert_nil Pali::Vocab.lemma_of({ "text" => "!", "lemma" => "!" })
    assert_nil Pali::Vocab.lemma_of(word("x", lemma: "x" * 61))
  end
end
