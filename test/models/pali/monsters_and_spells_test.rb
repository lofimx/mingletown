require "test_helper"

class Pali::MonstersAndSpellsTest < ActiveSupport::TestCase
  KNOWN = %w[ lumiere feu ].map { Pali::Catalogue.item(it) }.freeze

  def said(text) = Pali::Spells.said(text, KNOWN)&.key

  test "a spell is said if its word is in what was said, whatever the accents and marks" do
    assert_equal %w[ lumiere lumiere feu ], [ "Lumière !", "euh… LUMIERE", "du feu, vite" ].map { said(it) }
    assert_nil said("glace"), "a word not learnt yet"
    assert_nil said("feuille"), "only whole words"
    assert_nil said(nil)
  end

  test "each monster has a French name, a model, and a weakness that is a spell" do
    Pali::Monster.all.each do |monster|
      assert monster.words["fr"].present?, monster.id
      assert Pali::Catalogue::ASSETS.join("#{monster.model}.glb").file?, monster.id
      assert_not_empty Array(monster.weak), monster.id
      Array(monster.weak).each do |weakness|
        assert Pali::Catalogue.item(weakness).spell, "#{monster.id}: #{weakness}"
        assert_operator monster.harm(weakness), :>, monster.harm("plume")
      end
    end
    assert_raises(KeyError) { Pali::Monster.fetch("dragon") }
  end

  test "wounds heal when it's left alone, and a beaten one comes back" do
    now = Time.current
    assert_equal 2, Pali::Monster.fetch("gobelin").wounds_now(2, now - 5, now:)
    assert_equal 0, Pali::Monster.fetch("gobelin").wounds_now(2, now - 31, now:)
    assert_not Pali::Monster.back?(now - 9.minutes, now:)
    assert Pali::Monster.back?(now - 10.minutes, now:)
  end

  test "deeds: one a cell, the last one counting; a beaten monster is only gone for a while" do
    player, map = Pali::Player.for(username("Rae")), pali_map("foret")
    Pali::Deed.note(player, map, 4, 13, "wounded", wounds: 1)
    assert_empty Pali::Deed.wire(player, map)
    Pali::Deed.note(player, map, 4, 13, "beaten", wounds: 3)
    assert_equal [ [ 4, 13, "beaten" ] ], Pali::Deed.wire(player, map).map { it.values_at(:x, :z, :kind) }
    assert_empty Pali::Deed.wire(player, map, now: 11.minutes.from_now)
    assert_empty Pali::Deed.wire(Pali::Player.for(username("Sam")), map), "everyone's own"
  end
end
