require "test_helper"

class Pali::CatalogueTest < ActiveSupport::TestCase
  test "every model has a name, eras, and a model file to draw it from" do
    Pali::Catalogue.models.each_value do |m|
      assert m.name.present?, m.key
      assert_not_empty m.eras, m.key
      assert (m.eras - %w[ ancient modern ]).empty?, m.key
      next unless m.drawn?

      assert Pali::Catalogue::ASSETS.join("#{m.key}.glb").file?, "#{m.key}: run script/pali/build_models.ts"
    end
  end

  test "every model drawn has its word in each language of its eras, in canonical Latin letters" do
    Pali::Catalogue.models.each_value.select(&:drawn?).each do |m|
      codes = m.eras.flat_map { Pali::Era.fetch(it).language_codes }.uniq.sort
      assert_equal codes, m.words.keys.sort, m.key
      m.words.each do |code, word|
        language = Pali::Language.fetch(code)
        assert_equal word, Pali::Script.to_latin(Pali::Script.to_devanagari(word, language), language), "#{m.key} (#{code}): #{word}"
      end
    end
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
