require "test_helper"

class Kenneymini::WorldTest < ActionDispatch::IntegrationTest
  setup { plaza }

  test "the world requires a name" do
    get kenneymini_root_path
    assert_redirected_to root_path
  end

  test "first visit asks for a character, then enters the map" do
    log_in "Pat"
    get kenneymini_root_path
    assert_redirected_to new_kenneymini_character_path

    post kenneymini_character_path, params: { character: "character-knight" }
    assert_redirected_to kenneymini_root_path
    follow_redirect!
    assert_select "#km-game[data-map-id='#{plaza.id}'][data-username='Pat']"
  end

  test "the map JSON is served under /kenneymini" do
    log_in "Pat"
    get kenneymini_map_path(plaza, format: :json)
    assert_equal "Plaza", response.parsed_body["name"]
    assert_equal 20, response.parsed_body.dig("map_data", "width")
  end
end
