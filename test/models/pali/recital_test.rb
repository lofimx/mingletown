require "test_helper"

class Pali::RecitalTest < ActiveSupport::TestCase
  PASSAGE = Pali::Library.passage("corbeau")

  def accuracy(said) = Pali::Recital.accuracy(PASSAGE.text, said)

  test "accuracy counts the words said, in order, whatever the accents and marks" do
    assert_equal 1.0, accuracy(PASSAGE.text)
    assert_equal 1.0, accuracy("maitre corbeau sur un arbre perche tenait en son bec un fromage maitre renard par l odeur alleche lui tint a peu pres ce langage he bonjour monsieur du corbeau que vous etes joli que vous me semblez beau")
    assert_equal 0.0, accuracy("")
    assert_operator accuracy(PASSAGE.text.lines.first(3).join), :<, 0.6
    assert_operator accuracy(PASSAGE.text.split.reverse.join(" ")), :<, 0.3
  end

  test "saying everything over and over isn't accurate" do
    assert_operator accuracy("#{PASSAGE.text} " * 2), :<=, 0.5
  end

  test "said aloud it must be mostly right, and not flat; typed, nearly all right" do
    assert result(0.6, 2).won?
    assert_not result(1.0, 1).won?
    assert_not result(0.5, 5).won?
    assert result(0.8, nil).won?
    assert_not result(0.7, nil).won?
  end

  test "a reply is scored here, from what was heard; anything else is nil" do
    heard = { heard: PASSAGE.text, drama: 4, comment: "Bravo !", comment_english: "Bravo!" }
    assert_equal({ accuracy: 100, drama: 4, comment: "Bravo !", comment_english: "Bravo!", won: true }, Pali::Recital.parse(heard.to_json, passage: PASSAGE).as_wire)
    assert_nil Pali::Recital.parse(heard.merge(drama: 9).to_json, passage: PASSAGE)
    assert_nil Pali::Recital.parse("Bravo !", passage: PASSAGE)
  end

  private

  def result(accuracy, drama) = Pali::Recital::Result.new(accuracy:, drama:, comment: nil, comment_english: nil)
end
