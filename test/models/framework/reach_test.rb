require "test_helper"

class Framework::ReachTest < ActiveSupport::TestCase
  test "you reach your own cell and the four next to it, not diagonals" do
    assert Framework::Reach.within?({ "x" => 2.4, "z" => 2.0 }, 3, 2)
    assert Framework::Reach.within?({ "x" => 2.0, "z" => 2.0 }, 2, 2)
    assert_not Framework::Reach.within?({ "x" => 1.4, "z" => 2.0 }, 3, 2)
    assert_not Framework::Reach.within?({ "x" => 2.0, "z" => 1.0 }, 3, 2)
    assert_not Framework::Reach.within?({ "x" => nil, "z" => nil }, 3, 2)
  end

  test "a shop reaches two cells in a straight line, across its counter" do
    assert Framework::Reach.within?({ "x" => 3, "z" => 4 }, 3, 2, kind: "shop")
    assert Framework::Reach.within?({ "x" => 1, "z" => 2 }, 3, 2, kind: "shop")
    assert Framework::Reach.within?({ "x" => 3, "z" => 3 }, 3, 2, kind: "shop")
    assert_not Framework::Reach.within?({ "x" => 2, "z" => 3 }, 3, 2, kind: "shop"), "not diagonally"
    assert_not Framework::Reach.within?({ "x" => 3, "z" => 5 }, 3, 2, kind: "shop")
    assert_not Framework::Reach.within?({ "x" => 3, "z" => 4 }, 3, 2, kind: "chest"), "others, a cell"
    assert Framework::Reach.within?({ "x" => 3, "z" => 4 }, 3, 2, kind: "npc"), "a receptionist, across the desk"
  end
end
