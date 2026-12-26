require "test_helper"

class Pali::UndergroundActionsTest < ActionCable::Channel::TestCase
  tests Pali::MapChannel

  setup do
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
  end

  def be_on(slug, x, z)
    @player.enter(pali_map(slug), at: { "x" => x, "z" => z })
    @at = { "x" => x.to_f, "z" => z.to_f, "facing" => 0.0 }
    subscribe map_id: pali_map(slug).id
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  test "boarding the train you stand next to" do
    be_on "egouts-lapin-perdu", 12, 7
    perform :board, x: 12, z: 6, at: @at
    assert last("boarded")
    ride = @player.reload.ride
    assert_equal [ "egouts-chanterelle", { "x" => 12, "z" => 8 } ], [ ride.to_slug, ride.arrive ]
  end

  test "not from across the platform, nor anything that isn't a train" do
    be_on "egouts-lapin-perdu", 8, 10
    perform :board, x: 12, z: 6, at: @at
    perform :board, x: 7, z: 9, at: @at
    assert_nil last("boarded")
    assert_nil @player.reload.ride
  end

  test "eating gives all your hearts back, once, and only food can be eaten" do
    @player.keep("pizza")
    @player.keep("baton")
    be_on "egouts-lapin-perdu", 12, 7
    @player.update_columns(hearts: 1, last_hit_at: Time.current)
    perform :eat, item: "baton"
    assert_nil last("ate")
    perform :eat, item: "pizza"
    assert_equal [ "pizza", Framework::Health::MAX ], [ last("ate")["item"]["key"], last("ate")["hearts"] ]
    assert_equal [ %w[ baton ], Framework::Health::MAX ], [ @player.reload.bag, @player.hearts ]
    assert_no_difference(-> { transmissions.size }) { perform :eat, item: "pizza" }
  end

  test "one of your merveilles follows you, or none; never one you haven't got" do
    @player.merveilles.create!(kind: "krakinou")
    be_on "lapin-perdu", 3, 9
    perform :follow, merveille: "krakinou"
    assert_equal "krakinou", @player.reload.companion
    perform :follow, merveille: "dragonnet"
    assert_equal "krakinou", @player.reload.companion
    perform :follow, merveille: nil
    assert_nil @player.reload.companion
    assert_nil last("following")["merveille"]
  end
end
