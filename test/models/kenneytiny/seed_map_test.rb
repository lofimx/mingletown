require "test_helper"

class Kenneytiny::SeedMapTest < ActiveSupport::TestCase
  include ShopLayoutAssertions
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

  test "Town Square's houses open: the stone one into the Shop, the wooden one into the Cottage; each leads back" do
    doors = MAPS["town-square"]["portals"].to_h { [ it["to"], [ it["x"], it["z"] ] ] }
    assert_equal({ "dungeon" => [ 16, 9 ], "shop" => [ 14, 4 ], "cottage" => [ 3, 4 ] }, doors)
    assert_equal [ "town-square" ], MAPS["shop"]["portals"].map { it["to"] }
    assert_equal [ "town-square" ], MAPS["cottage"]["portals"].map { it["to"] }
  end

  test "the Shop's blacksmith sells from behind a counter, and has nothing to take for free" do
    usables = Kenneytiny::Map.new(map_data: MAPS["shop"]).usables
    assert_equal [ [ 6, 1, "Blacksmith" ] ], usables.select { it["kind"] == "shop" }.map { it.values_at("x", "z", "name") }
    assert_behind_counter MAPS["shop"], keeper: [ 6, 1 ], front: [ 6, 3 ]
    assert_not usables.any? { %w[ weapon rack ].include?(it["kind"]) }
  end

  test "an existing Town Square gets its house doors once, leaving the rest alone" do
    old = MAPS["town-square"].deep_dup
    old["portals"].select! { it["to"] == "dungeon" }
    [ [ 14, 4 ], [ 3, 4 ] ].each do |x, z|
      old["objects"].reject! { it["x"] == x && it["z"] == z }
      old["objects"] << { "tile" => "town:85", "x" => x, "z" => z, "blocks" => true, "layer" => "standing" }
    end
    opened = Kenneytiny::SeedMap.with_house_doors(old)
    assert_equal MAPS["town-square"]["portals"].sort_by { it["to"] }, opened["portals"].sort_by { it["to"] }
    assert opened["objects"].none? { it["blocks"] && [ [ 14, 4 ], [ 3, 4 ] ].include?([ it["x"], it["z"] ]) }
    assert old["portals"].one?, "the original is left alone"
    assert_equal opened, Kenneytiny::SeedMap.with_house_doors(opened), "twice is the same as once"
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

  test "every seed map passes the map editor's checks" do
    sizes = MAPS.transform_values { { "width" => it["width"], "height" => it["height"] } }
    MAPS.each { |slug, data| assert Kenneytiny::MapValidator.call(data, destinations: sizes).ok?, slug }
  end

  test "the Shop and Cottage keep their barrels in barrels, not mine track" do
    %w[ shop cottage ].each do |slug|
      tiles = MAPS[slug]["objects"].map { it["tile"] }
      assert_includes tiles, "town:130", slug
      assert_empty tiles & %w[ dungeon:67 dungeon:68 dungeon:65 ], slug
    end
  end

  test "an existing Shop or Cottage is refitted once; one a moderator rebuilt is left alone" do
    old_shop = MAPS["shop"].deep_dup.tap { |d| d["objects"] = d["objects"].reject { it["tile"] == "dungeon:86" } << { "tile" => "dungeon:74", "x" => 6, "z" => 3, "blocks" => true, "layer" => "standing" } }
    assert_equal MAPS["shop"], Kenneytiny::SeedMap.refit("shop", old_shop)
    rebuilt = MAPS["shop"].deep_dup.tap { |d| d["objects"] = [] }
    assert_equal rebuilt, Kenneytiny::SeedMap.refit("shop", rebuilt)

    old_cottage = MAPS["cottage"].deep_dup.tap { |d| d["objects"].find { it["tile"] == "town:130" }["tile"] = "dungeon:67" }
    refitted = Kenneytiny::SeedMap.refit("cottage", old_cottage)
    assert_equal MAPS["cottage"], refitted
    assert_equal refitted, Kenneytiny::SeedMap.refit("cottage", refitted), "twice is the same as once"
  end
end
