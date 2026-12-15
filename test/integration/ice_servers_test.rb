require "test_helper"

class IceServersTest < ActionDispatch::IntegrationTest
  test "requires a name" do
    get api_ice_servers_path
    assert_response :unauthorized
  end

  test "falls back to STUN when no TURN credentials are configured" do
    log_in "Ivy"
    get api_ice_servers_path
    assert_equal [ { "urls" => "stun:stun.cloudflare.com:3478" } ], response.parsed_body["ice_servers"]
  end
end
