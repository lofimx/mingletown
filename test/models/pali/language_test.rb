require "test_helper"

class Pali::LanguageTest < ActiveSupport::TestCase
  test "the languages, by code" do
    assert_equal %w[ pi sa hi fr ja ], Pali::Language.all.map(&:code)
    assert_equal "Sanskrit", Pali::Language.fetch("sa").name
    assert_raises(KeyError) { Pali::Language.fetch("en") }
  end

  test "Pali and Sanskrit are written in IAST, Hindi in Devanagari, French and Japanese in their own" do
    assert_equal :iast, Pali::Language.fetch("pi").script
    assert_equal :iast, Pali::Language.fetch("sa").script
    assert_equal :devanagari, Pali::Language.fetch("hi").script
    assert_equal %w[ pi-Latn hi-Deva fr ja ], %w[ pi hi fr ja ].map { Pali::Language.fetch(it).tag }
  end

  test "words are spaced, but for punctuation, and Japanese ones not at all" do
    assert Pali::Language.fetch("fr").spaced?("Bonjour", "madame")
    assert_not Pali::Language.fetch("fr").spaced?("madame", "!")
    assert_not Pali::Language.fetch("fr").spaced?("l'", "école")
    assert_not Pali::Language.fetch("ja").spaced?("学校", "は")
  end

  test "values compare by code" do
    assert_equal Pali::Language.fetch("pi"), Pali::Language.fetch(:pi)
  end
end
