require "test_helper"

class Framework::TrappedTest < ActiveSupport::TestCase
  # A map drawn in cells: # is a wall, O a way out, S the start.
  def trapped?(rows, at, hops: {})
    cells = rows.each_with_index.flat_map { |row, z| row.each_char.with_index.map { |c, x| [ [ x, z ], c ] } }.to_h
    Framework::Trapped.at?(at, open: cells.reject { |_, c| c == "#" }.keys.to_set, outs: cells.select { |_, c| c == "O" }.keys.to_set, start: cells.key("S"), hops:)
  end

  test "in a wall, off the map, or walled in" do
    room = [ "S..O", "####", "...." ]
    assert trapped?(room, [ 1, 1 ])
    assert trapped?(room, [ 9, 9 ])
    assert trapped?(room, [ 1, 2 ])
    assert_not trapped?(room, [ 2, 0 ])
    assert_not trapped?(room, [ 0, 0 ])
  end

  test "a hop is a way, but corners aren't" do
    assert_not trapped?([ "S.O", "###", "..." ], [ 0, 2 ], hops: { [ 1, 2 ] => [ [ 1, 0 ] ] })
    assert trapped?([ "SO#", "##." ], [ 2, 1 ])
  end

  test "where nobody could get out, nobody's trapped" do
    assert_not trapped?([ "S.#O" ], [ 1, 0 ])
  end
end
