require "test_helper"

class Kenneytiny::TileTest < ActiveSupport::TestCase
  test "parses <pack>:<index> for every Tiny pack" do
    %w[ town dungeon battle ski farm factory city ].each { assert_equal it, Kenneytiny::Tile.parse("#{it}:0").pack }
  end

  test "finds a tile on its sheet, with Battle's sheet 18 tiles wide" do
    assert_equal [ 1, 7 ], Kenneytiny::Tile.parse("dungeon:85").then { [ it.column, it.row ] }
    assert_equal [ 1, 1 ], Kenneytiny::Tile.parse("battle:19").then { [ it.column, it.row ] }
  end

  test "rejects unknown packs and tiles off the sheet" do
    [ "space:1", "town:132", "battle:198", "town:x", "town" ].each do |ref|
      assert_raises(ArgumentError, ref) { Kenneytiny::Tile.parse(ref) }
    end
  end

  test "valid? is parse without raising" do
    assert Kenneytiny::Tile.valid?("farm:12")
    assert_not Kenneytiny::Tile.valid?("farm:999")
  end
end
