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
end
