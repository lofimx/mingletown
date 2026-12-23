require "test_helper"

module Doom
  class UnitsTest < ActiveSupport::TestCase
    test "a cell is 64 map units, z grows south, and a whole number is a cell's middle" do
      units = Units.new(origin_x: -64, origin_y: 128)
      assert_equal({ "x" => 0.0, "z" => 0.0 }, units.cell(-32, 96))
      assert_equal({ "x" => 2.0, "z" => 1.5 }, units.cell(96, 0))
      assert_equal [ 96.0, 0.0 ], units.map_units(2, 1.5)
    end

    test "Doom's angles (anticlockwise from east) become facings that walk along (sin f, cos f)" do
      { 0 => [ 1, 0 ], 90 => [ 0, -1 ], 180 => [ -1, 0 ], 270 => [ 0, 1 ] }.each do |degrees, (dx, dz)|
        f = Units.facing(degrees)
        assert_in_delta dx, Math.sin(f), 1e-9, degrees
        assert_in_delta dz, Math.cos(f), 1e-9, degrees
        assert f > -Math::PI && f <= Math::PI
      end
    end
  end
end
