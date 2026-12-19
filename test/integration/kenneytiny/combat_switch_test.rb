require "test_helper"

# The "Up for a fight" switch on the Settings page (Framework::CombatSwitch).
class Kenneytiny::CombatSwitchTest < ActionDispatch::IntegrationTest
  test "claimed names switch it on; it stays on for 24 hours, then can be switched off" do
    claimed("Dee")
    log_in "Dee", password: "hunter2hunter2"
    get settings_path
    assert_select "#kt-combat ~ form input[type=submit][value=?]", "I'm up for a fight"

    travel_to Time.zone.parse("2026-12-19 12:00:00") do
      patch kenneytiny_combat_path, params: { on: "1" }
      assert_redirected_to settings_path(anchor: "kt-combat")
      assert Kenneytiny::Player.for(username("Dee")).up_for_a_fight?
      get settings_path
      assert_select "#kt-combat ~ form", /on, until at least/
      assert_select "#kt-combat ~ form input[type=submit]", 0

      patch kenneytiny_combat_path, params: { on: "0" }
      assert_match "It stays on until", flash[:alert]
      assert Kenneytiny::Player.for(username("Dee")).up_for_a_fight?
    end

    travel_to Time.zone.parse("2026-12-20 12:00:00") do
      patch kenneytiny_combat_path, params: { on: "0" }
      assert_not Kenneytiny::Player.for(username("Dee")).up_for_a_fight?
    end
  end

  test "switching on again doesn't reset the lock" do
    claimed("Dee")
    log_in "Dee", password: "hunter2hunter2"
    travel_to(Time.zone.parse("2026-12-19 12:00:00")) { patch kenneytiny_combat_path, params: { on: "1" } }
    travel_to(Time.zone.parse("2026-12-20 11:00:00")) { patch kenneytiny_combat_path, params: { on: "1" } }
    assert_equal Time.zone.parse("2026-12-19 12:00:00"), Kenneytiny::Player.for(username("Dee")).combat_on_at
  end

  test "unclaimed names can't fight" do
    log_in "Zed"
    get settings_path
    assert_select "#kt-combat ~ p", /Set a password for your name/
    patch kenneytiny_combat_path, params: { on: "1" }
    assert_not Kenneytiny::Player.for(username("Zed")).up_for_a_fight?
  end
end
