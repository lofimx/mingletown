require "test_helper"

class CloudflareTurnTest < ActiveSupport::TestCase
  test "tests never call Cloudflare: TURN isn't configured, so there are no ICE servers" do
    assert_nil Rails.configuration.x.cloudflare_turn
    assert_nil CloudflareTurn.ice_servers
  end

  test "normalize collapses Cloudflare's servers into one STUN and one TURN entry, without port 53" do
    cloudflare = [
      { "urls" => [ "stun:stun.cloudflare.com:3478", "stun:stun.cloudflare.com:53" ] },
      { "urls" => [ "turn:turn.cloudflare.com:3478?transport=udp", "turn:turn.cloudflare.com:53?transport=udp" ],
        "username" => "u1", "credential" => "c1" },
      { "urls" => "turns:turn.cloudflare.com:443?transport=tcp", "username" => "u2", "credential" => "c2" }
    ]

    assert_equal [
      { urls: [ "stun:stun.cloudflare.com:3478" ] },
      { urls: [ "turn:turn.cloudflare.com:3478?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp" ],
        username: "u1", credential: "c1" }
    ], CloudflareTurn.normalize(cloudflare)
  end

  test "normalize gives nil when Cloudflare sends nothing usable" do
    assert_nil CloudflareTurn.normalize(nil)
    assert_nil CloudflareTurn.normalize([ { "urls" => [ "stun:stun.cloudflare.com:53" ] } ])
  end
end
