require "test_helper"

class Framework::ReachTest < ActiveSupport::TestCase
  test "you reach your own cell and the four next to it, not diagonals" do
    assert Framework::Reach.within?({ "x" => 2.4, "z" => 2.0 }, 3, 2)
    assert Framework::Reach.within?({ "x" => 2.0, "z" => 2.0 }, 2, 2)
    assert_not Framework::Reach.within?({ "x" => 1.4, "z" => 2.0 }, 3, 2)
    assert_not Framework::Reach.within?({ "x" => 2.0, "z" => 1.0 }, 3, 2)
    assert_not Framework::Reach.within?({ "x" => nil, "z" => nil }, 3, 2)
  end
end
