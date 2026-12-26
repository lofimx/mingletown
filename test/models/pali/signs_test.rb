require "test_helper"

class Pali::SignsTest < ActiveSupport::TestCase
  test "every word on every sign has its dictionary form and its meaning" do
    Pali::Signs.all.each do |id, text|
      words = Pali::Signs.words(text)
      assert_equal text, words.map { it["text"] }.join, "#{id}: nothing is lost in the splitting"
      words.select { it["text"].match?(/\p{L}/) }.each { |word| assert word.values_at("lemma", "gloss", "grammar").all?(&:present?), "#{id}: #{word["text"].inspect} has no meaning" }
    end
  end

  # Quests' titles and hints, where they're in French (Pali::Journal).
  def quest_texts = Pali::Quest.all.flat_map { [ it.title_fr, *it.steps.map(&:hint_fr) ] }.compact + [ "Lis la carte de Biscotte." ]

  test "every word of a quest's French title or hint has its meaning, and every quest in the dream has a title" do
    words = quest_texts.flat_map { Pali::Signs.words(Pali::Signs.spaced(it), also: Pali::Journal.names) }.select { it["text"].match?(/\p{L}/) }
    assert_empty words.reject { it.values_at("lemma", "gloss", "grammar").all?(&:present?) }.map { it["text"] }
    assert_empty Pali::Quest.all.select { it.era.dream? && it.name && !it.title_fr }.map(&:id)
  end

  test "every word in the glossary is on a sign or in a quest" do
    used = (Pali::Signs.all.values + quest_texts).flat_map { Pali::Signs.words(Pali::Signs.spaced(it)) }.map { it["text"] }
    assert_empty Pali::Signs.glossary.keys.reject { |key| used.any? { it.casecmp?(key) } }
  end

  test "the texts fit on a sign, in letters French has" do
    Pali::Signs.all.each do |id, text|
      assert_equal text, Framework::SignText.clean(text), id
      assert_empty text.downcase.scan(/\p{L}/).uniq - Pali::Reply::FRENCH_LETTERS.to_a, id
    end
  end

  test "phrases stay together, elided words come apart, and capitals tell East from is" do
    words = Pali::Signs.words(Pali::Signs.fetch("bells"))
    assert_equal({ "text" => "D'abord", "lemma" => "d'abord", "gloss" => "first", "grammar" => "adv." }, words.find { it["text"].start_with?("D") })
    assert_includes Pali::Signs.words(Pali::Signs.fetch("fountain")).map { it["text"] }, "L'"
    assert_equal "east", Pali::Signs.words("Est : les").first["gloss"]
    assert_equal "is", Pali::Signs.words("il est").last["gloss"]
  end

  test "a sign's words go with it; one with a text of its own has none" do
    ours = Pali::Usables.describe({ "model" => "sign", "sign" => { "text" => Pali::Signs.fetch("road") } })
    assert_equal "fr", ours["lang"]
    assert_equal "Nord", ours["words"].first["text"]
    assert_equal({ "kind" => "sign", "name" => "sign" }, Pali::Usables.describe({ "model" => "sign", "sign" => { "text" => "Speak Pali!" } }))
  end

  test "signs are in French where only French is spoken, and in English where Pali is too; places there have French names" do
    french = Pali::SeedMap::MAPS.keys.index_with { Pali::SeedMap.draw(it) }.select { |_, map| %w[ gallia france quebec ].include?(map["region"]) }
    texts = ->(maps) { maps.flat_map { |map| map["objects"].filter_map { it.dig("sign", "text") } } }
    dream, waking = french.values.partition { it["region"] == "gallia" }
    assert_equal Pali::Signs.all.values.sort, texts.(dream).uniq.sort
    assert_empty texts.(waking) & Pali::Signs.all.values
    names = french.keys.map { Pali::SeedMap::MAPS.dig(it, :name) } + french.values.flat_map { |map| map["portals"].map { it["label"] } }
    assert_empty names.grep(/\b(the|of|road|park|square)\b/i)
  end
end
