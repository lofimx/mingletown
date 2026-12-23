require "test_helper"

module Doom
  class MapSettingsTest < ActiveSupport::TestCase
    DATA = {
      "spawn" => { "x" => 1, "z" => 1, "facing" => 0 },
      "objects" => [ { "thing" => 3, "type" => 30001, "x" => 2, "z" => 1 }, { "thing" => 4, "type" => 30007, "x" => 4, "z" => 1 },
                     { "thing" => 5, "type" => 30003, "x" => 5, "z" => 1 } ],
      "exits" => [ { "line" => 7, "x" => 3, "z" => 0, "arrive" => { "x" => 3, "z" => 1 } } ],
      "portals" => []
    }.freeze
    DESTINATIONS = { "boardroom" => { "name" => "Boardroom", "arrive" => { "x" => 4, "z" => 5 } } }.freeze

    def apply(signs: {}, portals: {}) = MapSettings.call(DATA, signs:, portals:, destinations: DESTINATIONS)

    test "signs keep cleaned text, whether visitors may write, and a link; a character keeps only what it says" do
      result = apply(signs: { "3" => { "text" => "Welcome!\r\n", "dynamic" => "1", "link" => { "label" => "Help", "path" => "/doom" } },
                              "4" => { "text" => "Hi, I'm Robin.", "dynamic" => "1" } })
      assert result.ok?
      sign, robin, cabinet = result.map_data["objects"]
      assert_equal({ "text" => "Welcome!", "dynamic" => true, "link" => { "label" => "Help", "path" => "/doom" } }, sign["sign"])
      assert_equal({ "text" => "Hi, I'm Robin." }, robin["sign"])
      assert_nil cabinet["sign"]
    end

    test "settings for things that can't carry words, or that aren't there, are ignored" do
      assert_nil apply(signs: { "5" => { "text" => "x" }, "99" => { "text" => "y" } }).map_data["objects"].last["sign"]
    end

    test "too much text, or a link off the site, is refused with where it is" do
      assert_equal [ "The notice stand at 2, 1 is too long: #{Framework::SignText::LIMITS}." ], apply(signs: { "3" => { "text" => "x" * 501 } }).errors
      assert_equal [ "The notice stand at 2, 1 can only link to a page on this site (an address starting with /)." ],
        apply(signs: { "3" => { "text" => "x", "link" => { "label" => "Away", "path" => "https://example.com" } } }).errors
    end

    test "an exit given a destination becomes a portal arriving at that map's spawn; a blank one stays a plain exit" do
      result = apply(portals: { "7" => "boardroom" })
      assert_equal [ { "line" => 7, "x" => 3, "z" => 0, "to" => "boardroom", "label" => "Boardroom", "arrive" => { "x" => 4, "z" => 5 } } ],
        result.map_data["portals"]
      assert_empty apply(portals: { "7" => "" }).map_data["portals"]
    end

    test "a destination that isn't one of the space's other maps is refused" do
      assert_equal [ "The exit at 3, 0 leads to a map that isn't in this space." ], apply(portals: { "7" => "elsewhere" }).errors
    end
  end
end
