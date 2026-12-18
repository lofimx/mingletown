require "test_helper"

class Kenneytiny::CharacterTest < ActiveSupport::TestCase
  test "every character is a distinct tile on a Tiny sheet" do
    tiles = Kenneytiny::Character::TILES.values
    assert_equal tiles.uniq, tiles
    assert tiles.all? { Kenneytiny::Tile.valid?(it) }
  end

  test "characters come from several packs" do
    packs = Kenneytiny::Character::TILES.values.map { Kenneytiny::Tile.parse(it).pack }.uniq
    assert_equal %w[ battle city dungeon factory farm ski ], packs.sort
  end

  test "labels are the ids in words, capitalised" do
    assert_equal "Wizard", Kenneytiny::Character.label("wizard")
    assert_equal "Red soldier", Kenneytiny::Character.label("red-soldier")
  end
end
