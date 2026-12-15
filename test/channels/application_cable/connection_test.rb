require "test_helper"

class ApplicationCable::ConnectionTest < ActionCable::Connection::TestCase
  test "connects with a logged-in session and claims the name" do
    connect session: { username: "Quinn", presence_token: "t1" }
    assert_equal "Quinn", connection.username.display
    assert Presence.held_by_other?(username("Quinn"), "other")
  end

  test "rejects a socket without a session" do
    assert_reject_connection { connect }
  end

  test "rejects a socket whose name is held by another session" do
    Presence.claim(username("Quinn"), token: "someone-else")
    assert_reject_connection { connect session: { username: "Quinn", presence_token: "t1" } }
  end
end
