require "test_helper"

class Pali::StoredItemTest < ActiveSupport::TestCase
  setup do
    @player = Pali::Player.for(username("Rae"))
    %w[ bretzel lavande lumiere cle-barriere ].each { @player.keep(it) }
  end

  def kept(place) = Pali::StoredItem.wire(@player, place).map { [ it[:key], it[:count] ] }

  test "into the chest and out again, and as many as you like" do
    assert Pali::StoredItem.put(@player, "coffre", "bretzel")
    assert_not @player.reload.carries?("bretzel")
    assert_not Pali::StoredItem.put(@player, "coffre", "bretzel"), "you've none left"
    @player.keep("bretzel")
    assert Pali::StoredItem.put(@player, "coffre", "bretzel")
    assert_equal [ [ "bretzel", 2 ] ], kept("coffre")
    assert_empty kept("placard")

    assert Pali::StoredItem.take(@player, "coffre", "bretzel")
    assert_not Pali::StoredItem.take(@player, "coffre", "bretzel"), "the bag holds one of each"
    assert_equal [ [ "bretzel", 1 ] ], kept("coffre")
    assert @player.reload.carries?("bretzel")
  end

  test "never a magic word, nor what a gate asks for, nor what isn't a thing, nor in no such place" do
    %w[ lumiere cle-barriere no-such-thing ].each { assert_not Pali::StoredItem.put(@player, "coffre", it), it }
    assert_not Pali::StoredItem.put(@player, "poche", "lavande")
    assert @player.reload.carries_all?(%w[ lumiere cle-barriere lavande ])
  end
end
