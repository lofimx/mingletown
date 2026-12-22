require "test_helper"

class RateLimitsTest < ActionDispatch::IntegrationTest
  setup { RateLimits.store = ActiveSupport::Cache::MemoryStore.new }
  teardown { RateLimits.store = nil }

  def wrong_login(name) = post(session_path, params: { username: name, password: "wrong-password" })

  test "logins are limited per address" do
    User.create!(username: "Bea", password: "hunter2hunter2")
    RateLimits::LOGIN_PER_IP.times { wrong_login("Bea") }
    assert_not_equal RateLimits::MESSAGE, flash[:alert]

    wrong_login("Bea")
    assert_redirected_to root_path
    assert_equal RateLimits::MESSAGE, flash[:alert]
    post session_path, params: { username: "Bea", password: "hunter2hunter2" }
    assert_equal RateLimits::MESSAGE, flash[:alert], "even the right password waits"
  end

  test "logins are limited per name, from any address" do
    User.create!(username: "Bea", password: "hunter2hunter2")
    RateLimits::LOGIN_PER_NAME.times do |i|
      post session_path, params: { username: "bea", password: "wrong" }, headers: { "REMOTE_ADDR" => "10.0.0.#{i}" }
    end
    post session_path, params: { username: "BEA", password: "wrong" }, headers: { "REMOTE_ADDR" => "10.0.1.1" }
    assert_equal RateLimits::MESSAGE, flash[:alert]
    post session_path, params: { username: "Cal" }, headers: { "REMOTE_ADDR" => "10.0.1.2" }
    assert_equal "Cal", session[:username], "other names are unaffected"
  end

  test "changing a password and space passwords are limited too" do
    post session_path, params: { username: "Pat" }
    (RateLimits::PASSWORD_PER_IP + 1).times { patch password_settings_path, params: { password: "x", password_confirmation: "y" } }
    assert_equal RateLimits::MESSAGE, flash[:alert]

    space = make_space("club", visibility: "private", access: "password", password: "letmein")
    (RateLimits::PASSWORD_PER_IP + 1).times { post pass_kenneymini_space_path(space), params: { password: "nope" } }
    assert_equal RateLimits::MESSAGE, flash[:alert]
  end

  test "name lookups are limited per address" do
    RateLimits::NAME_LOOKUPS_PER_IP.times { get "/api/name_claim", params: { name: "Bea#{it}" } }
    assert_response :success
    get "/api/name_claim", params: { name: "Bea" }
    assert_response :too_many_requests
  end
end
