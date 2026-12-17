require "application_system_test_case"

class MingletownLoadingScreenTest < ApplicationSystemTestCase
  # It fades out over 400 ms; a click during the fade must reach the page, not the
  # invisible overlay (a busy machine can stretch the fade well past 400 ms).
  test "once the page has loaded, the fading loading screen takes no clicks" do
    visit root_path
    assert_selector "#mt-loading.mt-loading--done", visible: :all
    assert_equal "none", evaluate_script("getComputedStyle(document.getElementById('mt-loading')).pointerEvents")
  end
end
