require "test_helper"

class SessionsTest < ActionDispatch::IntegrationTest
  test "logging in with a free name shows the world picker" do
    log_in "Lena"
    follow_redirect!
    assert_select "[data-testid=current-name]", "Lena"
    assert_select "a[href='/kenneymini']", /Enter Kenney Mini/
  end

  test "an unclaimed name that is online elsewhere is refused" do
    Presence.claim(username("Lena"), token: "someone-else")
    log_in "lena"
    follow_redirect!
    assert_select "[role=alert]", /online with that name/
    assert_select "[data-testid=current-name]", false
  end

  test "a claimed name needs its password" do
    User.create!(username: "Mo", password: "password1")
    log_in "mo"
    follow_redirect!
    assert_select "[role=alert]", /claimed/

    log_in "mo", password: "password1"
    follow_redirect!
    assert_select "[data-testid=current-name]", "Mo"
  end

  test "logging out frees the name" do
    log_in "Nia"
    delete session_path
    assert_not Presence.held_by_other?(username("Nia"), "anyone")
  end

  test "setting a password claims the current name" do
    log_in "Omar"
    patch password_settings_path, params: { password: "password1", password_confirmation: "password1" }
    assert User.claimed("omar")&.authenticate("password1")
  end
end
