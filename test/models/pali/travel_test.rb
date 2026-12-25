require "test_helper"

class Pali::TravelTest < ActiveSupport::TestCase
  WAY = { "to" => "suttama", "label" => "Dhamma Suttama, Québec", "flag" => "quebec", "arrive" => { "x" => 1, "z" => 2 } }.freeze

  test "the ways a place opens onto: a list, or a single one as maps used to keep it" do
    assert_equal [ WAY ], Pali::Travel.ways({ "travel" => [ WAY ] })
    assert_equal [ WAY ], Pali::Travel.ways({ "travel" => WAY })
    assert_empty Pali::Travel.ways({ "model" => "mat" })
  end

  test "only a way it offers can be taken" do
    assert_equal WAY, Pali::Travel.to({ "travel" => [ WAY ] }, "suttama")
    assert_nil Pali::Travel.to({ "travel" => [ WAY ] }, "adicca")
  end

  test "players aren't told where they'd arrive" do
    assert_equal [ WAY.except("arrive") ], Pali::Travel.offered({ "travel" => [ WAY ] })
  end
end
