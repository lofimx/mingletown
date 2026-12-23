require "test_helper"

class Kenneymini::MapValidatorTest < ActiveSupport::TestCase
  DESTINATIONS = { "plaza" => { "width" => 20, "height" => 14 }, "meeting-room" => { "width" => 11, "height" => 9 }, "shop" => { "width" => 9, "height" => 8 },
                   "welcome" => { "width" => 16, "height" => 9 } }.freeze

  def floor(x, z) = { "pack" => "skate", "model" => "floor-concrete", "x" => x, "z" => z, "rot" => 0 }

  def small(**overrides)
    { "width" => 4, "height" => 4, "spawn" => { "x" => 0, "z" => 0 },
      "ground" => (0..3).flat_map { |x| (0..3).map { |z| floor(x, z) } }, "objects" => [], "portals" => [] }.merge(overrides.stringify_keys)
  end

  def validate(data) = Kenneymini::MapValidator.call(data, destinations: DESTINATIONS)

  test "the seed maps are valid" do
    assert validate(Kenneymini::SeedMap.plaza).ok?, validate(Kenneymini::SeedMap.plaza).errors.inspect
    assert validate(Kenneymini::SeedMap.meeting_room).ok?
    assert validate(Kenneymini::SeedMap.shop).ok?
    assert validate(Kenneymini::SeedMap.town_map("plaza")).ok?
    assert validate(Kenneymini::SeedMap.welcome).ok?, validate(Kenneymini::SeedMap.welcome).errors.inspect
  end

  test "a small valid map is normalised" do
    result = validate(small("objects" => [ { "pack" => "forest", "model" => "plant", "x" => 1, "z" => 1, "extra" => "x" } ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "pack" => "forest", "model" => "plant", "x" => 1, "z" => 1, "rot" => 0, "blocks" => false }, result.map_data["objects"].first)
    assert_equal 1, result.map_data["version"]
  end

  test "objects may stack, up to a limit" do
    stack = Array.new(8) { { "pack" => "dungeon", "model" => "coin", "x" => 1, "z" => 1 } }
    assert validate(small("objects" => stack)).ok?
    assert_includes validate(small("objects" => stack + [ stack.first ])).errors, "The cell at 1, 1 has more than 8 objects."
  end

  test "rejects bad sizes, unknown models, floors used as objects, out-of-bounds and duplicate floors" do
    assert_not validate(small("width" => 3)).ok?
    assert_not validate(small("width" => 65)).ok?
    assert_includes validate(small("objects" => [ { "pack" => "shop", "model" => "dragon", "x" => 1, "z" => 1 } ])).errors, "shop/dragon isn't a placeable object."
    assert_includes validate(small("objects" => [ { "pack" => "skate", "model" => "floor-concrete", "x" => 1, "z" => 1 } ])).errors, "skate/floor-concrete isn't a placeable object."
    assert_includes validate(small("ground" => [ floor(0, 0), floor(9, 9) ])).errors, "A floor tile at 9, 9 is outside the map."
    assert_includes validate(small("ground" => small["ground"] + [ floor(0, 0) ])).errors, "The cell at 0, 0 has more than one floor tile."
    assert_not validate(small("objects" => [ { "pack" => "forest", "model" => "plant", "x" => 1, "z" => 1, "rot" => 4 } ])).ok?
  end

  test "the spawn point needs open floor" do
    wall = { "pack" => "shop", "model" => "wall", "x" => 0, "z" => 0 }
    assert_includes validate(small("objects" => [ wall ])).errors, "The spawn point must be on a floor tile with nothing blocking it."
    assert validate(small("objects" => [ wall.merge("blocks" => false) ])).ok?, "a non-blocking wall is walkable"
  end

  test "portals need open floor, a label, a live destination and an arrival point inside it" do
    portal = { "x" => 3, "z" => 3, "to" => "plaza", "label" => "Plaza", "arrive" => { "x" => 9, "z" => 9 } }
    assert validate(small("portals" => [ portal ])).ok?
    assert_not validate(small("portals" => [ portal.merge("label" => " ") ])).ok?
    assert_includes validate(small("portals" => [ portal.merge("to" => "gone") ])).errors, "The portal at 3, 3 leads to a map that doesn't exist."
    assert_includes validate(small("portals" => [ portal.merge("arrive" => { "x" => 30, "z" => 1 }) ])).errors, "The portal at 3, 3 needs an arrival point inside plaza."
    assert_includes validate(small("portals" => [ portal, portal ])).errors, "The cell at 3, 3 has more than one portal."
  end

  test "garbage in gives errors, not exceptions" do
    assert_not validate(nil).ok?
    assert_not validate({ "width" => "big" }).ok?
    assert_not validate(small("ground" => "lots")).ok?
    assert_not validate(small("objects" => [ 1, nil ])).ok?
  end

  test "banners are Kenney Mini's signs" do
    banner = { "pack" => "dungeon", "model" => "banner", "x" => 1, "z" => 1, "rot" => 0, "sign" => { "text" => "Hi" } }
    result = validate(small("objects" => [ banner ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "text" => "Hi", "dynamic" => false }, result.map_data["objects"].first["sign"])
  end

  test "a sign may link to a page on this site, never another site" do
    banner = ->(link) { { "pack" => "dungeon", "model" => "banner", "x" => 1, "z" => 1, "rot" => 0, "sign" => { "text" => "Hi", "link" => link } } }
    result = validate(small("objects" => [ banner.({ "label" => " Choose a world ", "path" => "/worlds" }) ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "text" => "Hi", "dynamic" => false, "link" => { "label" => "Choose a world", "path" => "/worlds" } }, result.map_data["objects"].first["sign"])

    assert_equal({ "text" => "Hi", "dynamic" => false }, validate(small("objects" => [ banner.({ "label" => "", "path" => "" }) ])).map_data["objects"].first["sign"],
      "an empty link is no link")
    [ "https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)", "worlds" ].each do |path|
      assert_includes validate(small("objects" => [ banner.({ "label" => "Go", "path" => path }) ])).errors,
        "The sign at 1, 1 can only link to a page on this site (an address starting with /).", path
    end
    assert_includes validate(small("objects" => [ banner.({ "label" => "", "path" => "/worlds" }) ])).errors,
      "The sign at 1, 1 needs link text (up to 40 characters) for its link."
  end

  test "Security says what's set in the editor, and nothing else" do
    security = { "pack" => "characters", "model" => "character-male-c", "x" => 1, "z" => 1, "rot" => 0,
                 "sign" => { "text" => "Hello!", "dynamic" => true, "link" => { "label" => "Go", "path" => "/worlds" } } }
    result = validate(small("objects" => [ security ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "text" => "Hello!" }, result.map_data["objects"].first["sign"])
    assert_includes validate(small("objects" => [ security.merge("sign" => { "text" => "x" * 501 }) ])).errors,
      "Security at 1, 1 says too much: at most 500 characters and 12 lines."
  end
end
