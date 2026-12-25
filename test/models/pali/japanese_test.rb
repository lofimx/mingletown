require "test_helper"

class Pali::JapaneseTest < ActiveSupport::TestCase
  PAIRS = JSON.parse(Rails.root.join("test/fixtures/files/pali/japanese_pairs.json").read) # shared with app/frontend/pali/core/Japanese.test.ts

  test "rōmaji, as in the browser" do
    PAIRS["romaji"].each { |kana, romaji, grammar| assert_equal romaji, Pali::Japanese.romaji(kana, grammar), kana }
  end

  test "dictionary forms' readings, as in the browser" do
    PAIRS["lemma_readings"].each { |lemma, text, reading, expected| assert_equal [ expected ], [ Pali::Japanese.lemma_reading(lemma, text, reading) ], lemma }
  end

  test "a line in rōmaji, as in the browser" do
    assert_equal PAIRS["line"]["romaji"], Pali::Japanese.romaji_line(PAIRS["line"]["tokens"])
  end

  test "what's written in Japanese, and what's kana" do
    assert %w[ 学校 食べます コンビニ JR Tシャツ ].all? { Pali::Japanese.written?(it) }
    assert_not Pali::Japanese.written?("gakkō")
    assert Pali::Japanese.kana?("ラーメン")
    assert_not Pali::Japanese.kana?("学校")
    assert_equal "カナ1", Pali::Japanese.normalise("ｶﾅ１")
  end
end
