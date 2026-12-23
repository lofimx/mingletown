require "test_helper"

class Kenneymini::CharacterTest < ActiveSupport::TestCase
  test "the generic models have their own names" do
    assert_equal "Lofstrand", Kenneymini::Character.label("character-female-a")
    assert_equal "Pony Suit", Kenneymini::Character.label("character-female-d")
    assert_equal "Pirate", Kenneymini::Character.label("character-male-g")
  end

  test "the rest are named after their model" do
    assert_equal "Knight", Kenneymini::Character.label("character-knight")
  end

  test "every character has a distinct name, and every name is for a real character" do
    labels = Kenneymini::Character::ALL.map { Kenneymini::Character.label(it) }
    assert_equal labels.uniq, labels
    assert_empty Kenneymini::Character::NAMES.keys - Kenneymini::Character::ALL
  end

  test "a random character is any playable one but Security's, the Welcome room's greeter" do
    picks = 200.times.map { |i| Kenneymini::Character.random(random: Random.new(i)) }.uniq
    assert_equal (Kenneymini::Character::ALL - [ Kenneymini::Character::SECURITY ]).sort, picks.sort
    assert_not_includes picks, Kenneymini::Character::SECURITY
    assert_equal "Security", Kenneymini::Character.label(Kenneymini::Character::SECURITY)
  end
end
