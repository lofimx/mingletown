require "test_helper"

class Pali::LanguageTest < ActiveSupport::TestCase
  test "Pali, Sanskrit and Hindi, by code" do
    assert_equal %w[ pi sa hi ], Pali::Language.all.map(&:code)
    assert_equal "Sanskrit", Pali::Language.fetch("sa").name
    assert_raises(KeyError) { Pali::Language.fetch("en") }
  end

  test "Pali and Sanskrit are written in IAST, Hindi in Devanagari" do
    assert_equal :latin, Pali::Language.fetch("pi").script
    assert_equal :latin, Pali::Language.fetch("sa").script
    assert_equal :devanagari, Pali::Language.fetch("hi").script
  end

  test "values compare by code" do
    assert_equal Pali::Language.fetch("pi"), Pali::Language.fetch(:pi)
  end
end

class Pali::EraTest < ActiveSupport::TestCase
  test "Ancient India speaks Pali or Sanskrit; the modern day Hindi or Pali" do
    assert_equal %w[ pi sa ], Pali::Era.fetch("ancient").languages.map(&:code)
    assert_equal %w[ hi pi ], Pali::Era.fetch("modern").languages.map(&:code)
  end

  test "an era knows whether it speaks a language" do
    assert Pali::Era.fetch("modern").speaks?(Pali::Language.fetch("hi"))
    assert_not Pali::Era.fetch("ancient").speaks?(Pali::Language.fetch("hi"))
  end
end
