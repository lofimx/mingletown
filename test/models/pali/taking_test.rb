require "test_helper"

class Pali::TakingTest < ActiveSupport::TestCase
  setup { @player = Pali::Player.for(username("Rae")) }

  def item(key, **changes) = Pali::Catalogue.item(key).with(**changes)

  test "a quest item is taken only while a quest wants it, finishing that step" do
    taken = Pali::Taking.call(@player, item("goat"))
    assert_equal [ "goat", "find" ], [ taken.outcome.quest, taken.outcome.step ]
    assert_equal "carried", Pali::Taking.call(@player, item("goat")).refused

    @player.hand_over("goat")
    assert_equal "not_now", Pali::Taking.call(@player, item("goat")).refused, "the find step is done"
  end

  test "anything else simply goes in the bag, once" do
    plain = item("bowl", quest: false)
    assert Pali::Taking.call(@player, plain).kept
    assert_equal [ "bowl" ], @player.bag
    assert_equal "carried", Pali::Taking.call(@player, plain).refused
  end
end
