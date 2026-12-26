require "test_helper"

class Pali::ReadingTest < ActiveSupport::TestCase
  setup { @player = Pali::Player.for(username("Rae")).tap { it.update!(character: "leaf", map: pali_map("lapin-perdu")) } }

  test "every card is well formed: its pictures are three, different, and have stills" do
    cards = Pali::Quest.all.select(&:reading?).flat_map { |quest| quest.steps.map { Pali::Reading.new(quest:, step: it) } }
    assert_operator cards.size, :>=, 34
    cards.each do |card|
      at = "#{card.quest.id}/#{card.step.id}"
      assert_equal 3, card.choices.uniq.size, at
      card.choices.each do |word|
        assert Pali::Pictures.still?(word), "#{at}: #{word}"
        assert_path_exists Rails.public_path.join("pali/assets", Pali::Pictures.still(word))
      end
      assert card.read?(card.text, typed: true), at
      assert_equal 1, card.step.npcs.size, at
    end
    assert_operator cards.map { |c| c.choices.index(c.step.card["picture"]) }.tally.values.max, :<, cards.size / 2, "the right picture isn't always in one place"
  end

  test "near enough by voice, nearly exact by typing, whatever the accents" do
    card = card("ga_lire_histoires", 1)
    assert card.read?("un elephant joue du piano", typed: true)
    assert card.read?("Un éléphant jour de piano")
    assert card.read?("éléphant joue piano")
    assert_not card.read?("éléphant", typed: true)
    assert_not card.read?("bonjour madame")
    assert_not card.read?("")
    assert card("ga_lire_animaux", 0).read?("le chas")
    assert_not card("ga_lire_animaux", 0).read?("la tortue")
  end

  test "whoever holds a card holds the next one once it's done, and none at the end" do
    biscotte = Pali::Persona.fetch("ga_biscotte")
    4.times do |i|
      card = Pali::Reading.for(@player, biscotte)
      assert_equal "card_#{i + 1}", card.step.id
      outcome = Pali::Quests.new(@player.reload).card(card.quest, card.step)
      assert_equal [ i + 1, 4 ], outcome.progress
      assert_equal i == 3, outcome.done
    end
    assert_nil Pali::Reading.for(@player, biscotte)
    assert_equal 4, @player.reload.coins
  end

  test "the journal has this place's cards, marks who holds them, and never puts them first" do
    journal = Pali::Journal.new(@player, @player.map).as_wire
    assert_equal "le chat", journal[:cards]["ga_biscotte"][:text]
    assert_not journal[:cards]["ga_biscotte"].key?(:picture), "the answer isn't told"
    assert_not_includes journal[:cards].keys, "fr_baker"
    assert_equal "read", journal[:marks]["ga_levain"] if journal[:marks]["ga_levain"] != "next"

    card = Pali::Reading.for(@player, Pali::Persona.fetch("ga_biscotte"))
    Pali::Quests.new(@player).card(card.quest, card.step)
    journal = Pali::Journal.new(@player, @player.map).as_wire
    entry = journal[:quests].find { it[:id] == "ga_lire_animaux" }
    assert_equal "Read Biscotte's card.", entry[:next][:hint]
    assert_not_equal "ga_lire_animaux", journal[:up][:quest]
  end

  private

  def card(quest, step) = Pali::Quest.fetch(quest).then { Pali::Reading.new(quest: it, step: it.steps[step]) }
end
