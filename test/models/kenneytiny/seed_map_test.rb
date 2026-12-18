require "test_helper"

class Kenneytiny::SeedMapTest < ActiveSupport::TestCase
  MAPS = Kenneytiny::SeedMap::MAPS.to_h { |slug, _| [ slug, Kenneytiny::SeedMap.public_send(slug.underscore) ] }.freeze

  def cells(list) = list.map { |c| [ c["x"], c["z"] ] }

  def blocked(data) = cells(data["objects"].select { it["blocks"] })

  MAPS.each do |slug, data|
    test "#{slug}: one ground tile per cell, everything inside the map" do
      ground = cells(data["ground"])
      assert_equal data["width"] * data["height"], ground.size
      assert_equal ground.uniq, ground
      (data["ground"] + data["objects"] + data["portals"]).each do |c|
        assert c["x"].between?(0, data["width"] - 1) && c["z"].between?(0, data["height"] - 1), c.inspect
      end
    end

    test "#{slug}: every tile is on a sheet that has been imported" do
      (data["ground"] + data["objects"]).each do |c|
        tile = Kenneytiny::Tile.parse(c["tile"])
        assert Rails.public_path.join("kenneytiny/assets/#{tile.pack}/tilemap.png").exist?, tile.pack
      end
    end

    test "#{slug}: the spawn is free" do
      assert_not_includes blocked(data), data["spawn"].values_at("x", "z")
    end

    test "#{slug}: portals are walkable and arrive on free ground away from portals" do
      assert_not_empty data["portals"]
      data["portals"].each do |portal|
        assert_not_includes blocked(data), [ portal["x"], portal["z"] ]
        target = MAPS.fetch(portal["to"])
        arrive = portal["arrive"].values_at("x", "z")
        assert_not_includes blocked(target), arrive
        assert_not_includes cells(target["portals"]), arrive
      end
    end
  end

  test "seeds the world's own space, public, with Town Square as its home map" do
    assert tiny_town.town?
    assert_equal "public", tiny_town.visibility
    assert_equal "Kenney Tiny Town", tiny_town.name
    assert_equal town_square, tiny_town.home_map
  end

  test "seeding twice creates the town and each map once, and never overwrites edits" do
    town_square.update!(name: "Renamed")
    Kenneytiny::SeedMap.seed!
    assert_equal 1, Kenneytiny::Space.count
    assert_equal MAPS.keys.sort, Kenneytiny::Map.pluck(:slug).sort
    assert_equal "Renamed", town_square.reload.name
  end

  # The seed maps and every space template's maps: ground uses ground tiles,
  # objects never do (an opaque ground tile drawn as an object hides people's
  # feet), and each object is drawn on its tile's catalogue layer.
  ALL_MAPS = MAPS.merge(Kenneytiny::SpaceTemplate.all.flat_map { |t| t.maps.map { [ "#{t.key}/#{it.slug}", it.map_data ] } }.to_h).freeze

  ALL_MAPS.each do |name, data|
    test "#{name}: ground and objects follow the catalogue" do
      data["ground"].each { assert Kenneytiny::Catalogue.ground?(it["tile"]), "ground #{it.inspect}" }
      data["objects"].each do |o|
        assert_not Kenneytiny::Catalogue.ground?(o["tile"]), "a ground tile as an object: #{o.inspect}"
        assert_equal Kenneytiny::Catalogue.layer(o["tile"]), o["layer"], o.inspect
      end
    end
  end
end
