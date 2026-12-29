require "test_helper"

class Pali::GiftTest < ActiveSupport::TestCase
  BAG = %w[ menthe pomme gateau lumiere ].freeze

  def offered(text) = Pali::Gift.offered(text, BAG)&.item&.key

  test "food is offered by naming it with a giving word, or alone, however it was heard" do
    [ "Voici une pomme !", "tiens, la paume", "Pomme", "les pommes", "C'est une pomme pour toi.", "Je te donne ma pomme" ].each { assert_equal "pomme", offered(it), it }
    assert_equal "gateau", offered("Voilà un gâteau")
  end

  test "talking about food isn't giving it, and what isn't food is for a quest to take" do
    [ "J'aime la pomme", "Tu veux une pomme ?", "Bonjour !", "", "Voici de la menthe", "Voici une banane" ].each { assert_nil offered(it), it }
  end

  test "magic words can't be given, and a gift is kept with what was said" do
    assert_nil Pali::Gift.of("lumiere")
    assert_nil Pali::Gift.of("no-such-thing")
    gift = Pali::Gift.of("menthe")
    assert_equal gift, Pali::Gift.from([ gift.as_event ])
    assert_nil Pali::Gift.from([])
    assert_equal "Voici de la menthe !", gift.item.offer
  end

  test "whatever somebody in the dream realm asks for has its French for handing over" do
    dream = Pali::Quest.all.select { it.era.dream? && !it.errand? }
    dream.flat_map(&:steps).select { it.npcs.any? }.flat_map(&:takes).each { assert Pali::Catalogue.item(it).serving, it }
  end
end
