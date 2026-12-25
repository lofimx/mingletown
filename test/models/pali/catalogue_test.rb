require "test_helper"

class Pali::CatalogueTest < ActiveSupport::TestCase
  test "every model has a name, eras, and a model file to draw it from" do
    Pali::Catalogue.models.each_value do |m|
      assert m.name.present?, m.key
      assert_not_empty m.eras, m.key
      assert (m.eras - %w[ ancient modern dream ]).empty?, m.key
      next unless m.drawn?

      assert Pali::Catalogue::ASSETS.join("#{m.key}.glb").file?, "#{m.key}: run script/pali/build_models.ts"
    end
  end

  test "every model drawn has its word in each language spoken where it's found, as that language is written" do
    Pali::Catalogue.models.each_value.select(&:drawn?).each do |m|
      assert_words m.key, m.words, m.languages
    end
  end

  test "every item has its word in every language, and a dream one in those of the dream" do
    Pali::Catalogue.items.each_value { assert_words it.key, it.words, it.carried.keys == [ "dream" ] ? [ Pali::Language.fetch("fr") ] : Pali::Language.all }
  end

  # +words+: one in each of +languages+ (and the reading of a Japanese one); French may differ by country.
  def assert_words(key, words, languages)
    codes = languages.flat_map { it.japanese? ? [ it.code, "ja-Hira" ] : [ it.code ] }
    assert_equal codes.sort, (words.keys - %w[ fr-CA fr-FR ]).sort, key
    assert Pali::Japanese.kana?(words["ja-Hira"]), key if words.key?("ja-Hira")
    languages.select(&:indic?).each do |language|
      word = words[language.code]
      assert_equal word, Pali::Script.to_latin(Pali::Script.to_devanagari(word, language), language), "#{key} (#{language.code}): #{word}"
    end
  end

  test "a word as it's said in a country, where that differs" do
    words = { "fr" => "rocher", "fr-CA" => "roche", "pi" => "pāsāṇa" }
    say = ->(code, region) { Pali::Catalogue.word(words, Pali::Language.fetch(code), Pali::Region.fetch(region)) }
    assert_equal %w[ roche rocher pāsāṇa ], [ say.("fr", "quebec"), say.("fr", "france"), say.("pi", "quebec") ]
  end

  test "ground, blocking and uses" do
    assert Pali::Catalogue.model("ground/grass").ground
    assert Pali::Catalogue.model("house").blocks
    assert_not Pali::Catalogue.model("cell").blocks
    assert_equal "sign", Pali::Catalogue.model("sign").use
    assert_nil Pali::Catalogue.model("nothing")
  end

  test "usables: signs, with their names" do
    assert_equal({ "kind" => "sign", "name" => "sign" }, Pali::Usables.describe({ "model" => "sign" }))
    assert_nil Pali::Usables.describe({ "model" => "house" })
    assert_nil Pali::Usables.describe({ "model" => "nothing" })
  end

  test "characters have a model and a portrait for each era" do
    assert_includes Pali::Character::ALL, "indigo"
    assert_equal "Indigo", Pali::Character.label("indigo")
    assert_not Pali::Character.valid?("monk")
    Pali::Character::ALL.product(Pali::Era.all).each do |id, era|
      name = Pali::Character.model(id, era)
      assert Pali::Catalogue::ASSETS.join("characters/#{name}.glb").file?, name
      assert Pali::Catalogue::ASSETS.join("characters/previews/#{name}.png").file?, "#{name}: run script/pali/render_models.ts previews"
    end
  end
end
