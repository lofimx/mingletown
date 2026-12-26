require "test_helper"

class Pali::MerveilleTest < ActiveSupport::TestCase
  ALL = Pali::Merveille.all

  test "fifty, each with its own name, a French sentence, and English for both" do
    assert_equal [ 50, 50, 50 ], [ ALL.size, ALL.map(&:key).uniq.size, ALL.map(&:name).uniq.size ]
    ALL.each do |m|
      assert_match(/\A[a-z]+\z/, m.key)
      m.to_h.each_value { assert it.present?, m.key }
      assert_match(/\A(un|une|le|la|l')\b/i, m.kind, m.key)
      assert_operator m.line.length, :<=, 90, m.key
    end
  end

  test "one you haven't got, until you have them all" do
    had = ALL.map(&:key) - [ "krakinou" ]
    assert_equal "krakinou", Pali::Merveille.pick(had).key
    assert_includes ALL, Pali::Merveille.pick(ALL.map(&:key))
  end

  test "given: kept, and the first one follows you" do
    player = Pali::Player.for(username("Rae"))
    first = Pali::OwnedMerveille.give(player)
    second = Pali::OwnedMerveille.give(player)
    assert_not_equal first, second
    assert_equal [ first.key, second.key ].sort, player.merveilles.pluck(:kind).sort
    assert_equal first.key, player.companion
  end

  test "with all of them, one more is counted" do
    player = Pali::Player.for(username("Rae"))
    ALL.each { player.merveilles.create!(kind: it.key) }
    again = Pali::OwnedMerveille.give(player)
    assert_equal [ 50, 2 ], [ player.merveilles.count, player.merveilles.find_by!(kind: again.key).count ]
  end
end
