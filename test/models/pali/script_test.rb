require "test_helper"

class Pali::ScriptTest < ActiveSupport::TestCase
  FIXTURE = JSON.parse(Rails.root.join("test/fixtures/files/pali/script_pairs.json").read)

  FIXTURE["pairs"].each do |code, pairs|
    language = Pali::Language.fetch(code)

    test "#{code}: the shared pairs, Latin to Devanagari" do
      pairs.each { |latin, devanagari| assert_equal devanagari, Pali::Script.to_devanagari(latin, language), latin }
    end

    test "#{code}: the shared pairs, Devanagari to Latin" do
      pairs.each { |latin, devanagari| assert_equal latin, Pali::Script.to_latin(devanagari, language), devanagari }
    end
  end

  test "Hindi's nukta letters, in a language without them, read as their plain letters (as the browser does)" do
    { "hi" => "laṛakī sāfa", "pi" => "laḍakī sāpha", "sa" => "laḍakī sāpha" }.each do |code, latin|
      assert_equal latin, Pali::Script.to_latin("लड़की साफ़", Pali::Language.fetch(code)), code
    end
  end

  test "Velthuis and typed input are stored canonically, as the browser does" do
    %w[ velthuis normalise ].each do |set|
      FIXTURE[set].each do |code, cases|
        cases.each { |typed, canonical| assert_equal canonical, Pali::Script.normalise(typed, Pali::Language.fetch(code)), "#{set} #{code}: #{typed}" }
      end
    end
  end

  test "ṛ is vocalic r in Sanskrit, the flap ड़ in Hindi" do
    assert_equal "ऋ", Pali::Script.to_devanagari("ṛ", Pali::Language.fetch("sa"))
    assert_equal "बड़ा", Pali::Script.to_devanagari("baṛā", Pali::Language.fetch("hi"))
  end
end
