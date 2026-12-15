require "test_helper"

class Kenneymini::NamesTest < ActionDispatch::IntegrationTest
  setup do
    plaza
    %w[ Alfred Alice Bob ].each { |n| Kenneymini::Player.for(username(n)) }
    Presence.claim(username("Alfred"), token: "a")
    Presence.locate(username("Alfred"), "a", world: "kenneymini", location: "map:1")
  end

  test "autocompletes known names (online and offline) by prefix, excluding yourself" do
    log_in "Alice"
    get kenneymini_names_path(q: "al")
    assert_equal [ { "name" => "Alfred", "online" => true } ], response.parsed_body
    get kenneymini_names_path(q: "B")
    assert_equal [ { "name" => "Bob", "online" => false } ], response.parsed_body
  end

  test "requires a name" do
    get kenneymini_names_path(q: "al")
    assert_redirected_to root_path
  end
end
