require "test_helper"

class SettingsTest < ActionDispatch::IntegrationTest
  setup { log_in "Pat" }

  test "settings has audio and video, and each world's section" do
    get settings_path
    assert_response :success
    assert_select "section[data-device-settings] h2", "Audio and video"
    assert_select "section[data-world-settings=kenneymini] h2", "Kenney Mini"
    assert_select "section[data-world-settings=kenneytiny] h2", "Kenney Tiny"
    assert_select "section[data-world-settings=doom] h2", "Doom"
    assert_select "section[data-world-settings=pali] h2", "Pali"
    assert_select "section[data-world-settings=pali] h3#pl-ai-notice", "AI notice"
    assert_select "section[data-world-settings=pali] li", text: "Mingle Town may record ephemeral player data for up to 90 days."
    assert_select "section[data-world-settings] [role=switch]", text: /Walk with W A S D keys/, count: 4
    assert_select "section[data-world-settings] [role=switch]", text: /DM notifications/, count: 4
  end

  test "opened from a world, it links back there (and keeps that through a password change)" do
    get settings_path(back: "/kenneymini/maps/plaza")
    assert_select "a[href='/kenneymini/maps/plaza']", "Back to Kenney Mini"

    patch password_settings_path, params: { password: "short", password_confirmation: "short", back: "/kenneymini/maps/plaza" }
    assert_redirected_to settings_path(back: "/kenneymini/maps/plaza")
  end

  test "ignores back links to other sites" do
    %w[ https://evil.example //evil.example /\\evil.example javascript:alert(1) ].each do |back|
      get settings_path(back: back)
      assert_select "a", { text: /\ABack to (Kenney Mini|where you were)\z/, count: 0 }, back
    end
  end
end
