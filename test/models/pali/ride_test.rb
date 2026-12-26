require "test_helper"

class Pali::RideTest < ActiveSupport::TestCase
  WAY = { "to" => "egouts-chanterelle", "arrive" => { "x" => 12, "z" => 8 } }.freeze

  setup do
    @player = Pali::Player.for(username("Rae"))
    @now = Time.current.round
    @ride = Pali::Ride.board(@player, WAY, now: @now)
  end

  test "boarding again carries on the same ride; another way starts a new one" do
    @ride.update!(progress: 0.4)
    assert_equal @ride, Pali::Ride.board(@player, WAY)
    back = Pali::Ride.board(@player, WAY.merge("to" => "egouts-lapin-perdu"))
    assert_equal [ 0.0, 1 ], [ back.progress, Pali::Ride.where(player: @player).count ]
  end

  test "progress is believed as far as the fastest train could be, and never goes back" do
    @ride.report({ "progress" => 0.9 }, now: @now + 10)
    assert_in_delta 15 / 60.0, @ride.progress
    @ride.report({ "progress" => 0.1 }, now: @now + 11)
    assert_in_delta 15 / 60.0, @ride.progress
    @ride.report({ "progress" => 7 }, now: @now + 600)
    assert_equal 1.0, @ride.progress
  end

  test "speed, lying back and sleeping are remembered; nonsense isn't" do
    @ride.report({ "speed" => "fast", "reclined" => true, "asleep" => true }, now: @now)
    assert_equal [ "fast", true, true ], [ @ride.speed, @ride.reclined, @ride.asleep ]
    @ride.report({ "speed" => "warp", "reclined" => "maybe", "asleep" => nil, "progress" => "far" }, now: @now)
    assert_equal [ "fast", true, true, 0.0 ], [ @ride.speed, @ride.reclined, @ride.asleep, @ride.progress ]
  end

  test "going to another map ends it; staying on this one doesn't" do
    station = pali_map("egouts-lapin-perdu")
    @player.enter(station)
    ride = Pali::Ride.board(@player.reload, WAY)
    @player.enter(station)
    assert Pali::Ride.exists?(ride.id)
    @player.enter(pali_map("lapin-perdu"))
    assert_not Pali::Ride.exists?(ride.id)
  end
end
