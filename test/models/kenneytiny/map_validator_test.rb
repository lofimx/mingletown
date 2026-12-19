require "test_helper"

class Kenneytiny::MapValidatorTest < ActiveSupport::TestCase
  DESTINATIONS = { "town-square" => { "width" => 20, "height" => 14 }, "dungeon" => { "width" => 14, "height" => 10 } }.freeze

  def ground(x, z) = { "tile" => "town:0", "x" => x, "z" => z }

  def small(**overrides)
    { "width" => 4, "height" => 4, "spawn" => { "x" => 0, "z" => 0 },
      "ground" => (0..3).flat_map { |x| (0..3).map { |z| ground(x, z) } }, "objects" => [], "portals" => [] }.merge(overrides.stringify_keys)
  end

  def validate(data) = Kenneytiny::MapValidator.call(data, destinations: DESTINATIONS)

  test "the seed maps and templates are valid" do
    maps = [ Kenneytiny::SeedMap.town_square, Kenneytiny::SeedMap.dungeon ] + Kenneytiny::SpaceTemplate.all.flat_map { it.maps.map(&:map_data) }
    destinations = DESTINATIONS.merge(Kenneytiny::SpaceTemplate.all.flat_map(&:maps).to_h { [ it.slug, it.map_data.slice("width", "height") ] })
    maps.each do |data|
      result = Kenneytiny::MapValidator.call(data, destinations: destinations)
      assert result.ok?, result.errors.inspect
    end
  end

  test "a small valid map is normalised; objects take the catalogue's blocking and layer defaults" do
    result = validate(small("objects" => [ { "tile" => "town:29", "x" => 1, "z" => 1, "extra" => "x" }, { "tile" => "town:16", "x" => 2, "z" => 1 } ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "tile" => "town:29", "x" => 1, "z" => 1, "blocks" => false, "layer" => "flat" }, result.map_data["objects"].first)
    assert_equal [ true, "standing" ], result.map_data["objects"].last.values_at("blocks", "layer")
    assert_equal 1, result.map_data["version"]
  end

  test "an object's layer is kept when it's flat, standing or overhead, and rejected otherwise" do
    over = validate(small("objects" => [ { "tile" => "town:16", "x" => 1, "z" => 1, "layer" => "overhead" } ]))
    assert_equal "overhead", over.map_data["objects"].first["layer"]
    result = validate(small("objects" => [ { "tile" => "town:16", "x" => 1, "z" => 1, "layer" => "sky" } ]))
    assert_includes result.errors, "The object at 1, 1 has an unknown layer."
  end

  test "any tile from any pack may be ground or an object" do
    assert validate(small("ground" => small["ground"].map { it.merge("tile" => "battle:197") }, "objects" => [ { "tile" => "city:28", "x" => 1, "z" => 1 } ])).ok?
  end

  test "rejects unknown tiles, out-of-bounds cells, duplicate ground and overfull stacks" do
    assert_includes validate(small("objects" => [ { "tile" => "town:999", "x" => 1, "z" => 1 } ])).errors, "The object at 1, 1 has an unknown tile."
    assert_includes validate(small("ground" => [ ground(0, 0), ground(9, 9) ])).errors, "A ground tile at 9, 9 is outside the map."
    assert_includes validate(small("ground" => small["ground"] + [ ground(0, 0) ])).errors, "The cell at 0, 0 has more than one floor tile."
    stack = Array.new(9) { { "tile" => "town:29", "x" => 1, "z" => 1 } }
    assert_includes validate(small("objects" => stack)).errors, "The cell at 1, 1 has more than 8 objects."
  end

  test "the spawn and portals need open ground" do
    wall = { "tile" => "town:77", "x" => 0, "z" => 0 }
    assert_includes validate(small("objects" => [ wall ])).errors, "The spawn point must be on a floor tile with nothing blocking it."
    portal = { "x" => 3, "z" => 3, "to" => "dungeon", "label" => "Dungeon", "arrive" => { "x" => 7, "z" => 7 } }
    assert validate(small("portals" => [ portal ])).ok?
    assert_includes validate(small("portals" => [ portal.merge("to" => "gone") ])).errors, "The portal at 3, 3 leads to a map that doesn't exist."
  end

  test "garbage in gives errors, not exceptions" do
    assert_not validate(nil).ok?
    assert_not validate({ "width" => "big" }).ok?
    assert_not validate(small("ground" => "lots")).ok?
  end

  test "signs keep their text and whether visitors can write on them; other objects can't have one" do
    result = validate(small("objects" => [
      { "tile" => "town:83", "x" => 1, "z" => 1, "sign" => { "text" => " Hello\r\nthere ", "dynamic" => true, "extra" => 1 } },
      { "tile" => "town:16", "x" => 2, "z" => 1, "sign" => { "text" => "tree" } }
    ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "text" => "Hello\nthere", "dynamic" => true }, result.map_data["objects"].first["sign"])
    assert_not result.map_data["objects"].last.key?("sign")

    long = validate(small("objects" => [ { "tile" => "town:83", "x" => 1, "z" => 1, "sign" => { "text" => "a" * 501 } } ]))
    assert_includes long.errors, "The sign at 1, 1 is too long: at most 500 characters and 12 lines."
  end
end
